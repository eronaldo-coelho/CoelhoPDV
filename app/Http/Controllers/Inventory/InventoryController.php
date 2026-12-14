<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\ComplementGroup;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductTax;
use App\Models\StockMovement;
use App\Models\StoreFiscalConfig;
use App\Services\ActivityLogger;
use App\Services\CatalogCsvService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InventoryController extends Controller
{
    private const MAX_PRODUCT_IMAGES = 5;

    public function index(): Response
    {
        $products = Product::with(['category', 'images'])->orderedByCategory()->get();
        $categories = Category::orderBy('sort_order')->get();
        $movements = StockMovement::with('product:id,name,sku')
            ->latest()
            ->take(25)
            ->get();

        $totalInventoryValue = round((float) $products->sum(fn ($p) => $p->stock_quantity * $p->cost_price), 2);
        $potentialRevenue = round((float) $products->sum(fn ($p) => $p->stock_quantity * $p->price), 2);
        $lowStockCount = $products->filter(fn ($p) => $p->track_stock && $p->stock_quantity <= $p->min_stock)->count();

        return Inertia::render('Inventory/Index', [
            'products' => $products,
            'categories' => $categories,
            'movements' => $movements,
            'summary' => [
                'totalSkus' => $products->count(),
                'totalUnits' => $products->sum('stock_quantity'),
                'inventoryCostValue' => $totalInventoryValue,
                'potentialRevenue' => $potentialRevenue,
                'lowStockCount' => $lowStockCount,
            ],
        ]);
    }

    public function productTemplate(CatalogCsvService $csv): StreamedResponse
    {
        return $csv->download('modelo-produtos.csv', $this->productCsvHeaders(), []);
    }

    public function exportProducts(CatalogCsvService $csv): StreamedResponse
    {
        $products = Product::with('category')->orderedByCategory()->lazy();
        $rows = $products->map(fn (Product $product): array => [
            $product->sku,
            $product->barcode,
            $product->name,
            $product->category?->name,
            $product->description,
            number_format((float) $product->price, 2, ',', ''),
            number_format((float) $product->cost_price, 2, ',', ''),
            $product->stock_quantity,
            $product->min_stock,
            $product->unit,
            $product->track_stock ? 'sim' : 'não',
            $product->is_active ? 'sim' : 'não',
            in_array($product->channel, ['both', 'pos_only'], true) ? 'sim' : 'não',
            in_array($product->channel, ['both', 'delivery_only'], true) ? 'sim' : 'não',
        ]);

        return $csv->download('produtos.csv', $this->productCsvHeaders(), $rows);
    }

    public function importProducts(Request $request, CatalogCsvService $csv): RedirectResponse
    {
        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:10240'],
        ]);

        $rows = $csv->read($request->file('file'));
        if ($rows === []) {
            return back()->with('error', 'O arquivo está vazio ou não contém uma linha de cabeçalho válida.');
        }

        $imported = 0;
        $errors = [];
        $storeId = (int) $request->user()->store_id;

        foreach ($rows as $index => $row) {
            $line = $index + 2;
            $name = $csv->value($row, 'nome', 'nome do produto', 'name', 'product name', 'produto', 'product');
            $price = $csv->number($csv->value($row, 'preco', 'preco de venda', 'price', 'sale price'));
            $sku = $csv->value($row, 'sku', 'codigo', 'codigo do produto', 'product code', 'reference');
            $barcode = $csv->value($row, 'codigo de barras', 'barcode', 'ean');
            $stock = $csv->number($csv->value($row, 'estoque', 'quantidade', 'stock', 'stock quantity'));
            $minStock = $csv->number($csv->value($row, 'estoque minimo', 'min stock', 'minimum stock'));
            $stock = $stock !== null && floor($stock) === $stock ? (int) $stock : $stock;
            $minStock = $minStock !== null && floor($minStock) === $minStock ? (int) $minStock : $minStock;
            $costPrice = $csv->number($csv->value($row, 'preco de custo', 'custo', 'cost price'));
            $hasPdvColumn = $csv->has($row, 'pdv', 'pos', 'disponivel no pdv', 'vender no pdv', 'available in pos');
            $hasDeliveryColumn = $csv->has($row, 'delivery', 'entrega', 'disponivel no delivery', 'vender no delivery', 'available in delivery');
            if ($hasPdvColumn || $hasDeliveryColumn) {
                $pdvValue = $csv->value($row, 'pdv', 'pos', 'disponivel no pdv', 'vender no pdv', 'available in pos');
                $deliveryValue = $csv->value($row, 'delivery', 'entrega', 'disponivel no delivery', 'vender no delivery', 'available in delivery');

                if (($pdvValue !== '' && ! $csv->isBoolean($pdvValue)) || ($deliveryValue !== '' && ! $csv->isBoolean($deliveryValue))) {
                    $errors[] = 'Linha '.$line.': informe PDV e Delivery como Sim ou Não.';

                    continue;
                }

                $isAvailableInPos = $csv->boolean($pdvValue, true);
                $isAvailableInDelivery = $csv->boolean($deliveryValue, true);

                if (! $isAvailableInPos && ! $isAvailableInDelivery) {
                    $errors[] = 'Linha '.$line.': marque Sim em pelo menos um canal (PDV ou Delivery).';

                    continue;
                }

                $channel = match (true) {
                    $isAvailableInPos && $isAvailableInDelivery => 'both',
                    $isAvailableInPos => 'pos_only',
                    default => 'delivery_only',
                };
            } else {
                $channel = mb_strtolower($csv->value($row, 'canal', 'channel'));
                $channel = match ($channel) {
                    'pdv', 'pos' => 'pos_only',
                    'delivery', 'entrega', 'cardapio' => 'delivery_only',
                    '', 'todos', 'ambos', 'all' => 'both',
                    default => $channel,
                };
            }

            $validated = Validator::make([
                'name' => $name,
                'sku' => $sku ?: null,
                'barcode' => $barcode ?: null,
                'price' => $price,
                'cost_price' => $costPrice ?? 0,
                'stock_quantity' => $stock ?? 0,
                'min_stock' => $minStock ?? 5,
                'unit' => $csv->value($row, 'unidade', 'unit') ?: 'UN',
                'description' => $csv->value($row, 'descricao', 'description') ?: null,
                'category' => $csv->value($row, 'categoria', 'category') ?: null,
                'channel' => $channel,
            ], [
                'name' => ['required', 'string', 'max:150'],
                'sku' => ['nullable', 'string', 'max:50'],
                'barcode' => ['nullable', 'string', 'max:50'],
                'price' => ['required', 'numeric', 'min:0'],
                'cost_price' => ['numeric', 'min:0'],
                'stock_quantity' => ['integer', 'min:0'],
                'min_stock' => ['integer', 'min:0'],
                'unit' => ['string', 'max:10'],
                'description' => ['nullable', 'string', 'max:500'],
                'category' => ['nullable', 'string', 'max:100'],
                'channel' => ['in:both,pos_only,delivery_only'],
            ]);

            if ($validated->fails()) {
                $errors[] = 'Linha '.$line.': '.$validated->errors()->first();

                continue;
            }

            $data = $validated->validated();
            if ($data['sku'] !== null && Product::withoutGlobalScope('store')
                ->where('sku', $data['sku'])
                ->where(fn ($query) => $query->whereNull('store_id')->orWhere('store_id', '!=', $storeId))
                ->exists()) {
                $errors[] = 'Linha '.$line.': o SKU '.$data['sku'].' já está sendo usado por outra loja.';

                continue;
            }

            try {
                DB::transaction(function () use ($data, $row, $csv, $storeId, $request, &$imported): void {
                    $product = $data['sku'] !== null
                        ? Product::where('sku', $data['sku'])->first()
                        : null;
                    if (! $product && $data['barcode'] !== null) {
                        $product = Product::where('barcode', $data['barcode'])->first();
                    }

                    $categoryName = $csv->value($row, 'categoria', 'category');
                    $category = null;
                    if ($categoryName !== '') {
                        $category = Category::whereRaw('LOWER(name) = ?', [mb_strtolower($categoryName)])->first();
                        if (! $category) {
                            $category = Category::create([
                                'name' => $categoryName,
                                'slug' => Str::slug($categoryName).'-'.$storeId.'-'.Str::lower(Str::random(5)),
                                'sort_order' => Category::max('sort_order') + 1,
                            ]);
                        }
                    }

                    $previousStock = (int) ($product?->stock_quantity ?? 0);
                    $attributes = [
                        'category_id' => $category?->id,
                        'name' => $data['name'],
                        'sku' => $data['sku'] ?: ($product?->sku ?: 'PRD-'.strtoupper(Str::random(8))),
                        'barcode' => $data['barcode'],
                        'description' => $data['description'],
                        'price' => $data['price'],
                        'cost_price' => $data['cost_price'],
                        'stock_quantity' => $data['stock_quantity'],
                        'min_stock' => $data['min_stock'],
                        'unit' => mb_strtoupper($data['unit']),
                        'track_stock' => $csv->boolean($csv->value($row, 'controlar estoque', 'track stock'), true),
                        'is_active' => $csv->boolean($csv->value($row, 'ativo', 'active'), true),
                        'channel' => $data['channel'],
                    ];

                    if ($product) {
                        $product->update($attributes);
                    } else {
                        $product = Product::create($attributes);
                    }

                    $newStock = (int) $product->stock_quantity;
                    if ($product->track_stock && $newStock !== $previousStock) {
                        StockMovement::create([
                            'product_id' => $product->id,
                            'type' => $newStock > $previousStock ? 'in' : 'out',
                            'quantity' => abs($newStock - $previousStock),
                            'previous_stock' => $previousStock,
                            'new_stock' => $newStock,
                            'reason' => 'Importação de produtos CSV',
                            'reference' => $product->sku,
                            'user_id' => $request->user()->id,
                        ]);
                    }

                    $imported++;
                });
            } catch (\Throwable $exception) {
                report($exception);
                $errors[] = 'Linha '.$line.': não foi possível salvar o produto. Verifique se o SKU já existe.';
            }
        }

        $message = "Importação concluída: {$imported} produto(s) processado(s).";
        if ($errors !== []) {
            $message .= ' '.count($errors).' linha(s) com erro: '.implode(' | ', array_slice($errors, 0, 10));
        }

        return back()->with($errors === [] ? 'success' : 'error', $message);
    }

    /** @return array<int, string> */
    private function productCsvHeaders(): array
    {
        return ['SKU', 'Código de barras', 'Nome', 'Categoria', 'Descrição', 'Preço', 'Preço de custo', 'Estoque', 'Estoque mínimo', 'Unidade', 'Controlar estoque', 'Ativo', 'PDV', 'Delivery'];
    }

    public function createProduct(): Response
    {
        $categories = Category::orderBy('sort_order')->get();
        $complementGroups = ComplementGroup::with('complements')->where('is_active', true)->orderBy('sort_order')->orderBy('name')->get();
        $fiscalDefaults = StoreFiscalConfig::where('store_id', auth()->user()->store_id)->first();

        return Inertia::render('Inventory/CreateProduct', [
            'categories' => $categories,
            'complementGroups' => $complementGroups,
            'fiscalDefaults' => $fiscalDefaults,
        ]);
    }

    public function createCategory(): Response
    {
        return Inertia::render('Inventory/CreateCategory', [
            'nextOrder' => Category::count() + 1,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'category_id' => ['nullable', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:150'],
            'sku' => ['nullable', 'string', 'max:50'],
            'barcode' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:500'],
            'image' => ['nullable', 'image', 'max:4096'],
            'images' => ['nullable', 'array', 'max:'.self::MAX_PRODUCT_IMAGES],
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'image_order' => ['nullable', 'array', 'max:'.self::MAX_PRODUCT_IMAGES],
            'image_order.*' => ['string', 'max:40'],
            'video' => ['nullable', 'file', 'mimes:mp4,webm,mov', 'max:51200'],
            'price' => ['required', 'numeric', 'min:0'],
            'cost_price' => ['nullable', 'numeric', 'min:0'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'min_stock' => ['nullable', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:10'],
            'track_stock' => ['boolean'],
            'is_active' => ['boolean'],
            'channel' => ['nullable', 'string', 'in:both,pos_only,delivery_only'],
            'complement_groups' => ['nullable', 'array'],
            'complement_groups.*.id' => ['required', 'integer', 'exists:complement_groups,id'],
            'complement_groups.*.is_required' => ['nullable', 'boolean'],
            'complement_groups.*.min_choices' => ['nullable', 'integer', 'min:0', 'max:50'],
            'complement_groups.*.max_choices' => ['nullable', 'integer', 'min:1', 'max:50'],
            ...$this->productTaxRules(),
        ]);

        $taxData = $validated['tax'] ?? [];
        $complementGroupsData = $validated['complement_groups'] ?? [];
        unset($validated['tax'], $validated['complement_groups']);

        $rawStock = $request->input('stock_quantity');
        $hasStock = $rawStock !== null && $rawStock !== '';
        $stockQuantity = $hasStock ? (int) $rawStock : 0;
        $trackStock = $hasStock ? $request->boolean('track_stock', true) : false;

        $imageFiles = $this->productImageFiles($request);
        $imageOrder = $validated['image_order'] ?? [];
        $videoPath = $request->file('video')?->store('product_videos', 'public');

        DB::transaction(function () use ($validated, $taxData, $complementGroupsData, $request, $imageFiles, $imageOrder, $videoPath, $stockQuantity, $trackStock): void {
            unset($validated['image'], $validated['images'], $validated['image_order'], $validated['video']);
            $product = Product::create([
                ...$validated,
                'sku' => ! empty($validated['sku']) ? $validated['sku'] : 'PRD-'.strtoupper(Str::random(6)),
                'image_path' => null,
                'video_path' => $videoPath,
                'cost_price' => $validated['cost_price'] ?? 0,
                'stock_quantity' => $stockQuantity,
                'min_stock' => $validated['min_stock'] ?? 5,
                'unit' => $validated['unit'] ?? 'UN',
                'track_stock' => $trackStock,
                'is_active' => $validated['is_active'] ?? true,
                'channel' => $validated['channel'] ?? 'both',
            ]);

            $this->syncProductImages($product, $imageFiles, $imageOrder);

            $this->syncComplementGroups($product, $complementGroupsData);

            ProductTax::updateOrCreate(
                ['store_id' => $request->user()->store_id, 'product_id' => $product->id],
                $taxData,
            );

            if ($product->track_stock && $product->stock_quantity > 0) {
                StockMovement::create([
                    'product_id' => $product->id,
                    'type' => 'in',
                    'quantity' => $product->stock_quantity,
                    'previous_stock' => 0,
                    'new_stock' => $product->stock_quantity,
                    'reason' => 'Cadastro inicial de produto',
                    'reference' => $product->sku,
                    'user_id' => $request->user()?->id,
                ]);
            }
        });

        return redirect()->route('inventory.index')->with('success', 'Produto cadastrado no estoque!');
    }

    public function editProduct(Product $product): Response
    {
        $categories = Category::orderBy('sort_order')->get();
        $complementGroups = ComplementGroup::with('complements')->where('is_active', true)->orderBy('sort_order')->orderBy('name')->get();
        $fiscalDefaults = StoreFiscalConfig::where('store_id', auth()->user()->store_id)->first();
        $product->load(['tax', 'complementGroups', 'images']);
        $images = $product->images->map(fn (ProductImage $image): array => $image->toArray());
        if ($product->image_path && ! $product->images->contains(fn (ProductImage $image): bool => $image->image_path === $product->image_path)) {
            $images->push([
                'id' => null,
                'legacy' => true,
                'image_path' => $product->image_path,
                'image_url' => $product->image_url,
                'is_primary' => $images->isEmpty(),
                'sort_order' => (int) ($images->max('sort_order') ?? -1) + 1,
            ]);
        }
        $product->setRelation('images', $images);
        $product->setAttribute('video_url', $product->video_url);

        return Inertia::render('Inventory/EditProduct', [
            'product' => $product,
            'categories' => $categories,
            'complementGroups' => $complementGroups,
            'fiscalDefaults' => $fiscalDefaults,
        ]);
    }

    public function update(Request $request, Product $product, ActivityLogger $audit): RedirectResponse
    {
        abort_unless((int) $product->store_id === (int) $request->user()->store_id, 404);
        $previousPrice = round((float) $product->price, 2);
        $validated = $request->validate([
            'category_id' => ['nullable', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:150'],
            'sku' => ['nullable', 'string', 'max:50'],
            'barcode' => ['nullable', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:500'],
            'image' => ['nullable', 'image', 'max:4096'],
            'images' => ['nullable', 'array', 'max:'.self::MAX_PRODUCT_IMAGES],
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'image_order' => ['nullable', 'array', 'max:'.self::MAX_PRODUCT_IMAGES],
            'image_order.*' => ['string', 'max:40'],
            'remove_image' => ['nullable', 'boolean'],
            'video' => ['nullable', 'file', 'mimes:mp4,webm,mov', 'max:51200'],
            'remove_video' => ['nullable', 'boolean'],
            'price' => ['required', 'numeric', 'min:0'],
            'cost_price' => ['nullable', 'numeric', 'min:0'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'min_stock' => ['nullable', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:10'],
            'track_stock' => ['boolean'],
            'is_active' => ['boolean'],
            'channel' => ['nullable', 'string', 'in:both,pos_only,delivery_only'],
            'complement_groups' => ['nullable', 'array'],
            'complement_groups.*.id' => ['required', 'integer', 'exists:complement_groups,id'],
            'complement_groups.*.is_required' => ['nullable', 'boolean'],
            'complement_groups.*.min_choices' => ['nullable', 'integer', 'min:0', 'max:50'],
            'complement_groups.*.max_choices' => ['nullable', 'integer', 'min:1', 'max:50'],
            ...$this->productTaxRules(),
        ]);

        $taxData = $validated['tax'] ?? [];
        $complementGroupsData = $validated['complement_groups'] ?? [];
        unset($validated['tax'], $validated['complement_groups']);

        if ($request->has('stock_quantity')) {
            $rawStock = $request->input('stock_quantity');
            $hasStock = $rawStock !== null && $rawStock !== '';
            $validated['stock_quantity'] = $hasStock ? (int) $rawStock : 0;
            $validated['track_stock'] = $hasStock ? $request->boolean('track_stock', true) : false;
        }

        $imageFiles = $this->productImageFiles($request);
        $imageOrder = $validated['image_order'] ?? [];
        $removeImages = $request->boolean('remove_image');
        $removeVideo = $request->boolean('remove_video');

        $validated['cost_price'] = $validated['cost_price'] ?? 0;
        $validated['min_stock'] = $validated['min_stock'] ?? 0;

        unset($validated['image'], $validated['images'], $validated['image_order'], $validated['remove_image'], $validated['video'], $validated['remove_video']);
        DB::transaction(function () use ($product, $validated, $previousPrice, $audit, $request): void {
            $product->update($validated);
            $newPrice = round((float) $product->price, 2);

            if ($previousPrice !== $newPrice) {
                $audit->record(
                    $request,
                    'product.price_changed',
                    $product,
                    "Alterou o preço do produto {$product->name}",
                    ['price' => $previousPrice],
                    ['price' => $newPrice],
                );
            }
        });

        if ($removeVideo && ! $request->hasFile('video')) {
            $this->deletePublicFile($product->video_path);
            $product->video_path = null;
        }
        if ($request->hasFile('video')) {
            $this->deletePublicFile($product->video_path);
            $product->video_path = $request->file('video')->store('product_videos', 'public');
        }
        $product->save();

        $this->syncProductImages($product, $imageFiles, $imageOrder, $removeImages);

        ProductTax::updateOrCreate(
            ['store_id' => $request->user()->store_id, 'product_id' => $product->id],
            $taxData,
        );

        $this->syncComplementGroups($product, $complementGroupsData);

        return redirect()->route('inventory.index')->with('success', "Produto {$product->name} atualizado!");
    }

    private function syncComplementGroups(Product $product, array $groups): void
    {
        $sync = [];
        foreach ($groups as $index => $group) {
            $sync[$group['id']] = [
                'is_required' => isset($group['is_required']) ? (bool) $group['is_required'] : null,
                'min_choices' => $group['min_choices'] ?? null,
                'max_choices' => $group['max_choices'] ?? null,
                'sort_order' => $index,
            ];
        }
        $product->complementGroups()->sync($sync);
    }

    /** @return array<int, UploadedFile> */
    private function productImageFiles(Request $request): array
    {
        $files = $request->file('images', []);
        $files = is_array($files) ? array_values($files) : [$files];

        if ($request->hasFile('image')) {
            array_unshift($files, $request->file('image'));
        }

        return array_values(array_filter($files));
    }

    /**
     * @param  array<int, UploadedFile>  $files
     * @param  array<int, string>  $order
     */
    private function syncProductImages(Product $product, array $files, array $order, bool $removeAll = false): void
    {
        $existing = $product->images()->get()->keyBy('id');
        $legacyPath = $product->image_path;
        $legacyIsSeparate = $legacyPath && ! $existing->contains(fn (ProductImage $image): bool => $image->image_path === $legacyPath);

        if ($removeAll) {
            $order = [];
        } elseif ($order === []) {
            $order = $existing->keys()->map(fn (int $id): string => 'existing:'.$id)->all();
            if ($legacyIsSeparate) {
                array_unshift($order, 'existing:legacy');
            }
            foreach (array_keys($files) as $index) {
                $order[] = 'new:'.$index;
            }
        }

        $items = [];
        $usedTokens = [];
        foreach ($order as $token) {
            if (isset($usedTokens[$token])) {
                continue;
            }
            $usedTokens[$token] = true;

            if ($token === 'existing:legacy' && $legacyIsSeparate) {
                $items[] = ['type' => 'legacy', 'path' => $legacyPath];

                continue;
            }

            if (preg_match('/^existing:(\d+)$/', $token, $matches) === 1) {
                $image = $existing->get((int) $matches[1]);
                if (! $image) {
                    throw ValidationException::withMessages([
                        'image_order' => 'Uma das fotos selecionadas não pertence a este produto.',
                    ]);
                }
                $items[] = ['type' => 'existing', 'image' => $image];

                continue;
            }

            if (preg_match('/^new:(\d+)$/', $token, $matches) === 1 && isset($files[(int) $matches[1]])) {
                $items[] = ['type' => 'new', 'index' => (int) $matches[1]];

                continue;
            }

            throw ValidationException::withMessages([
                'image_order' => 'A ordem das fotos enviada é inválida.',
            ]);
        }

        if (count($items) > self::MAX_PRODUCT_IMAGES) {
            throw ValidationException::withMessages([
                'images' => 'Cada produto pode ter no máximo '.self::MAX_PRODUCT_IMAGES.' fotos.',
            ]);
        }

        $keptIds = [];
        $storedPaths = [];
        foreach ($items as $index => $item) {
            if ($item['type'] === 'existing') {
                /** @var ProductImage $image */
                $image = $item['image'];
                $image->update(['sort_order' => $index, 'is_primary' => $index === 0]);
                $keptIds[] = $image->id;
                $storedPaths[] = $image->image_path;

                continue;
            }

            if ($item['type'] === 'legacy') {
                $image = ProductImage::create([
                    'store_id' => $product->store_id,
                    'product_id' => $product->id,
                    'image_path' => $item['path'],
                    'sort_order' => $index,
                    'is_primary' => $index === 0,
                ]);
                $keptIds[] = $image->id;
                $storedPaths[] = $image->image_path;

                continue;
            }

            $path = $files[$item['index']]->store('product_images', 'public');
            $image = ProductImage::create([
                'store_id' => $product->store_id,
                'product_id' => $product->id,
                'image_path' => $path,
                'sort_order' => $index,
                'is_primary' => $index === 0,
            ]);
            $keptIds[] = $image->id;
            $storedPaths[] = $path;
        }

        $removed = $existing->reject(fn (ProductImage $image): bool => in_array($image->id, $keptIds, true));
        foreach ($removed as $image) {
            $this->deletePublicFile($image->image_path);
            $image->delete();
        }

        if ($legacyIsSeparate && ! collect($items)->contains(fn (array $item): bool => $item['type'] === 'legacy')) {
            $this->deletePublicFile($legacyPath);
        }

        $product->update(['image_path' => $storedPaths[0] ?? null]);
    }

    private function deletePublicFile(?string $path): void
    {
        if ($path && ! Str::startsWith($path, ['http://', 'https://'])) {
            Storage::disk('public')->delete($path);
        }
    }

    private function deleteProductMedia(Product $product): void
    {
        foreach ($product->images()->get() as $image) {
            $this->deletePublicFile($image->image_path);
        }

        $this->deletePublicFile($product->image_path);
        $this->deletePublicFile($product->video_path);
    }

    public function destroy(Product $product): RedirectResponse
    {
        $this->deleteProductMedia($product);
        $name = $product->name;
        $product->delete();

        return redirect()->route('inventory.index')->with('success', "Produto {$name} excluído!");
    }

    public function bulkDestroy(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:products,id'],
        ]);

        $products = Product::whereIn('id', $validated['ids'])->get();
        foreach ($products as $product) {
            $this->deleteProductMedia($product);
            $product->delete();
        }

        return redirect()->route('inventory.index')->with('success', count($products).' produto(s) excluído(s)!');
    }

    public function storeCategory(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'icon' => ['nullable', 'string', 'max:50'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        Category::create([
            'name' => $validated['name'],
            'slug' => Str::slug($validated['name']).'-'.($request->user()->store_id ?? '0').'-'.Str::random(3),
            'icon' => filled($validated['icon'] ?? null) ? $validated['icon'] : 'package',
            'sort_order' => $validated['sort_order'] ?? (Category::count() + 1),
        ]);

        return redirect()->route('inventory.index')->with('success', 'Categoria criada!');
    }

    public function editCategory(Category $category): Response
    {
        return Inertia::render('Inventory/EditCategory', [
            'category' => $category,
        ]);
    }

    public function updateCategory(Request $request, Category $category): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'icon' => ['nullable', 'string', 'max:50'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ]);

        $category->update([
            'name' => $validated['name'],
            'icon' => filled($validated['icon'] ?? null) ? $validated['icon'] : 'package',
            'sort_order' => $validated['sort_order'] ?? $category->sort_order,
        ]);

        return redirect()->route('inventory.index')->with('success', "Categoria {$category->name} atualizada!");
    }

    public function destroyCategory(Category $category): RedirectResponse
    {
        Product::where('category_id', $category->id)->update(['category_id' => null]);
        $name = $category->name;
        $category->delete();

        return redirect()->route('inventory.index')->with('success', "Categoria {$name} excluída!");
    }

    public function bulkDestroyCategories(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:categories,id'],
        ]);

        Product::whereIn('category_id', $validated['ids'])->update(['category_id' => null]);
        $count = Category::whereIn('id', $validated['ids'])->delete();

        return redirect()->route('inventory.index')->with('success', "{$count} categoria(s) excluída(s)!");
    }

    public function adjustStock(Request $request, Product $product): RedirectResponse
    {
        $validated = $request->validate([
            'type' => ['required', 'in:in,out,adjustment'],
            'quantity' => ['required', 'integer', 'min:1'],
            'reason' => ['nullable', 'string', 'max:200'],
        ]);

        DB::transaction(function () use ($validated, $product, $request): void {
            $locked = Product::lockForUpdate()->findOrFail($product->id);
            $previous = $locked->stock_quantity;
            $qty = (int) $validated['quantity'];

            if ($validated['type'] === 'in') {
                $newStock = $previous + $qty;
                $delta = $qty;
            } elseif ($validated['type'] === 'out') {
                $newStock = max(0, $previous - $qty);
                $delta = -($previous - $newStock);
            } else {
                $newStock = $qty;
                $delta = $qty - $previous;
            }

            $locked->update(['stock_quantity' => $newStock]);

            StockMovement::create([
                'product_id' => $locked->id,
                'type' => $validated['type'],
                'quantity' => $delta,
                'previous_stock' => $previous,
                'new_stock' => $newStock,
                'reason' => $validated['reason'] ?: 'Ajuste manual de estoque',
                'reference' => 'AJUSTE',
                'user_id' => $request->user()?->id,
            ]);
        });

        return back()->with('success', "Estoque de {$product->name} atualizado!");
    }

    /** @return array<string, array<int, string>> */
    private function productTaxRules(): array
    {
        $pisCofinsCodes = '01,02,03,04,05,06,07,08,09,49,50,51,52,53,54,55,56,60,61,62,63,64,65,66,67,70,71,72,73,74,75,98,99';

        return [
            'tax' => ['nullable', 'array'],
            'tax.ncm' => ['nullable', 'digits:8'],
            'tax.cfop' => ['nullable', 'digits:4'],
            'tax.origem' => ['nullable', 'in:0,1,2,3,4,5,6,7,8'],
            'tax.cst_icms' => ['nullable', 'in:00,10,20,30,40,41,50,51,60,70,90'],
            'tax.csosn_icms' => ['nullable', 'in:101,102,103,201,202,203,300,400,500,900'],
            'tax.aliquota_icms' => ['nullable', 'numeric', 'between:0,100'],
            'tax.cst_pis' => ['nullable', "in:{$pisCofinsCodes}"],
            'tax.aliquota_pis' => ['nullable', 'numeric', 'between:0,100'],
            'tax.cst_cofins' => ['nullable', "in:{$pisCofinsCodes}"],
            'tax.aliquota_cofins' => ['nullable', 'numeric', 'between:0,100'],
            'tax.aliquota_iss' => ['nullable', 'numeric', 'between:0,100'],
        ];
    }
}
