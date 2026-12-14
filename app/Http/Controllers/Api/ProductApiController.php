<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\ProductResource;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductApiController extends Controller
{
    public const MAX_BATCH = 1000;

    public const MAX_IMAGES = 5;

    public const PER_PAGE_OPTIONS = [5, 10, 20, 50, 100];

    /**
     * Lista produtos da loja com paginação (5/10/20/50/100), filtro por categoria e busca.
     *
     * Query: per_page, page, category_id, q, is_active, order
     */
    public function index(Request $request)
    {
        $storeId = $request->user()->store_id;

        $perPage = (int) $request->query('per_page', 10);
        if (! in_array($perPage, self::PER_PAGE_OPTIONS, true)) {
            $perPage = 10;
        }
        $page = (int) $request->query('page', 1);
        $categoryId = $request->query('category_id');
        $search = (string) $request->query('q', '');
        $isActive = $request->query('is_active');
        $order = $request->query('order');
        $allowedOrders = ['name', 'created_at', 'price', 'sku', 'barcode'];
        if ($order === null || $order === '' || ! in_array($order, $allowedOrders, true)) {
            $order = 'category';
        }

        $query = Product::where('store_id', $storeId)
            ->with(['category', 'images']);

        if ($categoryId !== null && $categoryId !== '') {
            $query->where('category_id', (int) $categoryId);
        }

        if ($isActive !== null && $isActive !== '') {
            $query->where('is_active', filter_var($isActive, FILTER_VALIDATE_BOOLEAN));
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('barcode', 'like', "%{$search}%");
            });
        }

        if ($order === 'category') {
            $query->orderedByCategory();
        } else {
            $query->orderBy($order);
        }

        $paginator = $query->paginate($perPage, ['*'], 'page', $page);

        return response()->json([
            'produtos' => ProductResource::collection($paginator->getCollection()),
            'total' => $paginator->total(),
            'pagina_atual' => $paginator->currentPage(),
            'ultima_pagina' => $paginator->lastPage(),
            'por_pagina' => $paginator->perPage(),
            'mais_resultados' => $paginator->currentPage() < $paginator->lastPage(),
            'filtros_aplicados' => [
                'categoria_id' => $categoryId,
                'busca' => $search,
                'ativo' => $isActive,
                'ordenacao' => $order,
            ],
        ]);
    }

    /**
     * Lista produtos de uma categoria específica (paginado).
     */
    public function byCategory(Request $request, int $categoryId)
    {
        $storeId = $request->user()->store_id;

        $category = Category::where('store_id', $storeId)
            ->where('id', $categoryId)
            ->first();

        if (! $category) {
            return response()->json([
                'message' => 'Categoria não encontrada na sua loja.',
                'exists' => false,
            ], 404);
        }

        $perPage = (int) $request->query('per_page', 10);
        if (! in_array($perPage, self::PER_PAGE_OPTIONS, true)) {
            $perPage = 10;
        }
        $page = (int) $request->query('page', 1);

        $query = Product::where('store_id', $storeId)
            ->where('category_id', $categoryId)
            ->with(['category', 'images'])
            ->orderBy('name');

        $paginator = $query->paginate($perPage, ['*'], 'page', $page);

        return response()->json([
            'categoria' => [
                'id' => $category->id,
                'nome' => $category->name,
            ],
            'produtos' => ProductResource::collection($paginator->getCollection()),
            'total' => $paginator->total(),
            'pagina_atual' => $paginator->currentPage(),
            'ultima_pagina' => $paginator->lastPage(),
            'por_pagina' => $paginator->perPage(),
            'mais_resultados' => $paginator->currentPage() < $paginator->lastPage(),
        ]);
    }

    /**
     * Retorna os detalhes de um produto específico pelo ID (inclui fotos e vídeo).
     */
    public function show(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $product = Product::where('store_id', $storeId)
            ->where('id', $id)
            ->with(['category', 'images', 'primaryImage', 'complementGroups.complements.images'])
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produto não encontrado na sua loja.',
                'exists' => false,
            ], 404);
        }

        return response()->json([
            'exists' => true,
            'produto' => new ProductResource($product),
        ]);
    }

    /**
     * Cadastra um novo produto na loja.
     *
     * Aceita opcionalmente 'imagem' (primeira foto, vira principal) e 'video'.
     */
    public function store(Request $request)
    {
        $storeId = $request->user()->store_id;

        $validated = $request->validate([
            'category_id' => ['nullable', 'integer', function ($attribute, $value, $fail) use ($storeId) {
                if ($value !== null) {
                    $exists = Category::where('store_id', $storeId)->where('id', $value)->exists();
                    if (! $exists) {
                        $fail('A categoria selecionada não pertence à sua loja.');
                    }
                }
            }],
            'name' => ['required', 'string', 'max:150'],
            'sku' => ['nullable', 'string', 'max:64', 'unique:products,sku,NULL,id,store_id,'.$storeId],
            'barcode' => ['nullable', 'string', 'max:64', 'unique:products,barcode,NULL,id,store_id,'.$storeId],
            'description' => ['nullable', 'string'],
            'imagem' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'video' => ['nullable', 'file', 'mimes:mp4,webm,mov', 'max:102400'],
            'price' => ['required', 'numeric', 'between:0,999999.99'],
            'cost_price' => ['nullable', 'numeric', 'between:0,999999.99'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'min_stock' => ['nullable', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:20'],
            'track_stock' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'channel' => ['nullable', 'string', 'in:both,pos_only,delivery_only'],
            'badge_color' => ['nullable', 'string', 'max:20'],
        ]);

        $product = DB::transaction(function () use ($storeId, $validated, $request): Product {
            $imageFile = $request->file('imagem') ?? $request->file('image');
            $videoFile = $request->file('video');

            unset($validated['imagem'], $validated['image'], $validated['video'], $validated['remove_image'], $validated['remove_video']);

            $validated['store_id'] = $storeId;
            $validated['sku'] = ! empty($validated['sku']) ? $validated['sku'] : 'PRD-'.strtoupper(Str::random(8));
            $validated['cost_price'] = $validated['cost_price'] ?? 0;
            $validated['stock_quantity'] = $validated['stock_quantity'] ?? 0;
            $validated['min_stock'] = $validated['min_stock'] ?? 5;
            $validated['unit'] = $validated['unit'] ?? 'un';
            $validated['track_stock'] = $validated['track_stock'] ?? true;
            $validated['is_active'] = $validated['is_active'] ?? true;
            $validated['channel'] = $validated['channel'] ?? 'both';

            $product = Product::create($validated);

            // Primeira foto enviada vira imagem principal do produto.
            if ($imageFile) {
                $path = $imageFile->store('product_images', 'public');
                $product->update(['image_path' => $path]);
                ProductImage::create([
                    'store_id' => $storeId,
                    'product_id' => $product->id,
                    'image_path' => $path,
                    'is_primary' => true,
                    'sort_order' => 1,
                ]);
            }

            // Vídeo opcional (1 por produto).
            if ($videoFile) {
                $path = $videoFile->store('product_videos', 'public');
                $product->update(['video_path' => $path]);
            }

            if ($product->track_stock && $product->stock_quantity > 0) {
                StockMovement::create([
                    'store_id' => $storeId,
                    'product_id' => $product->id,
                    'type' => 'in',
                    'quantity' => (int) $product->stock_quantity,
                    'previous_stock' => 0,
                    'new_stock' => (int) $product->stock_quantity,
                    'reason' => 'Cadastro inicial de produto (API)',
                    'reference' => $product->sku,
                    'user_id' => $request->user()?->id,
                ]);
            }

            return $product->fresh(['category', 'images', 'primaryImage']);
        });

        $product = Product::where('store_id', $storeId)
            ->where('id', $product->id)
            ->with(['category', 'images', 'primaryImage', 'complementGroups.complements.images'])
            ->first();

        return response()->json([
            'message' => 'Produto cadastrado com sucesso.',
            'produto' => new ProductResource($product),
        ], 201);
    }

    /**
     * Atualiza um produto existente.
     */
    public function update(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $product = Product::where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produto não encontrado na sua loja.',
                'exists' => false,
            ], 404);
        }

        $validated = $request->validate([
            'category_id' => ['nullable', 'integer', function ($attribute, $value, $fail) use ($storeId) {
                if ($value !== null) {
                    $exists = Category::where('store_id', $storeId)->where('id', $value)->exists();
                    if (! $exists) {
                        $fail('A categoria selecionada não pertence à sua loja.');
                    }
                }
            }],
            'name' => ['sometimes', 'required', 'string', 'max:150'],
            'sku' => ['sometimes', 'nullable', 'string', 'max:64', 'unique:products,sku,'.$id.',id,store_id,'.$storeId],
            'barcode' => ['sometimes', 'nullable', 'string', 'max:64', 'unique:products,barcode,'.$id.',id,store_id,'.$storeId],
            'description' => ['nullable', 'string'],
            'imagem' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'remove_image' => ['nullable', 'boolean'],
            'video' => ['nullable', 'file', 'mimes:mp4,webm,mov', 'max:102400'],
            'remove_video' => ['nullable', 'boolean'],
            'price' => ['sometimes', 'required', 'numeric', 'between:0,999999.99'],
            'cost_price' => ['nullable', 'numeric', 'between:0,999999.99'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'min_stock' => ['nullable', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:20'],
            'track_stock' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'channel' => ['nullable', 'string', 'in:both,pos_only,delivery_only'],
            'badge_color' => ['nullable', 'string', 'max:20'],
        ]);

        DB::transaction(function () use ($product, $validated, $request, $storeId): void {
            $imageFile = $request->file('imagem') ?? $request->file('image');
            $videoFile = $request->file('video');

            // Remove imagem principal do produto se solicitado.
            if ($request->boolean('remove_image') && $product->image_path) {
                Storage::disk('public')->delete($product->image_path);
                $validated['image_path'] = null;
            }

            // Atualiza/substitui a imagem principal (campo legacy image_path).
            if ($imageFile) {
                if ($product->image_path) {
                    Storage::disk('public')->delete($product->image_path);
                }
                $path = $imageFile->store('product_images', 'public');
                $validated['image_path'] = $path;

                // Garante que exista um registro de imagem principal na tabela product_images.
                $primary = $product->primaryImage;
                if ($primary) {
                    Storage::disk('public')->delete($primary->image_path);
                    $primary->delete();
                }
                ProductImage::create([
                    'store_id' => $storeId,
                    'product_id' => $product->id,
                    'image_path' => $path,
                    'is_primary' => true,
                    'sort_order' => 1,
                ]);
            }

            // Vídeo: remove se solicitado.
            if ($request->boolean('remove_video') && $product->video_path) {
                Storage::disk('public')->delete($product->video_path);
                $validated['video_path'] = null;
            }

            // Vídeo: substitui se enviado.
            if ($videoFile) {
                if ($product->video_path) {
                    Storage::disk('public')->delete($product->video_path);
                }
                $validated['video_path'] = $videoFile->store('product_videos', 'public');
            }

            $product->update($validated);
        });

        $product = Product::where('store_id', $storeId)
            ->where('id', $id)
            ->with(['category', 'images', 'primaryImage', 'complementGroups.complements.images'])
            ->first();

        return response()->json([
            'message' => 'Produto atualizado com sucesso.',
            'produto' => new ProductResource($product),
        ]);
    }

    /**
     * Exclui um produto e suas fotos/vídeo associados.
     */
    public function destroy(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $product = Product::where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produto não encontrado na sua loja.',
                'exists' => false,
            ], 404);
        }

        $name = $product->name;

        // Remove fotos da tabela product_images.
        foreach ($product->images as $image) {
            if ($image->image_path) {
                Storage::disk('public')->delete($image->image_path);
            }
            $image->delete();
        }

        // Remove imagem principal legacy.
        if ($product->image_path) {
            Storage::disk('public')->delete($product->image_path);
        }

        // Remove vídeo.
        if ($product->video_path) {
            Storage::disk('public')->delete($product->video_path);
        }

        $product->delete();

        return response()->json([
            'message' => "Produto {$name} excluído com sucesso.",
        ]);
    }

    /**
     * Busca um produto pelo código de barras (mantido para compatibilidade).
     */
    public function showByBarcode(Request $request, string $barcode)
    {
        $product = Product::where('store_id', $request->user()->store_id)
            ->where('barcode', $barcode)
            ->with(['category', 'images', 'primaryImage', 'complementGroups.complements.images'])
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produto não encontrado para este código de barras na sua loja.',
                'exists' => false,
            ], 404);
        }

        return response()->json([
            'exists' => true,
            'produto' => new ProductResource($product),
        ]);
    }

    /**
     * Lê um código de barras e adiciona o produto na hora.
     *
     * Se já existir um produto com esse código de barras na loja, ele é retornado
     * (e os campos enviados são mesclados/atualizados). Caso contrário, é criado.
     *
     * Recebe: { barcode, name?, sku?, category_id?, description?, price?, cost_price?,
     *          stock_quantity?, min_stock?, unit?, track_stock?, is_active?, channel? }
     */
    public function addByBarcode(Request $request)
    {
        $storeId = $request->user()->store_id;

        $validated = $request->validate([
            'barcode' => ['required', 'string', 'max:64'],
            'name' => ['nullable', 'string', 'max:150'],
            'sku' => ['nullable', 'string', 'max:64', 'unique:products,sku,NULL,id,store_id,'.$storeId],
            'category_id' => ['nullable', 'integer', function ($attribute, $value, $fail) use ($storeId) {
                if ($value !== null) {
                    $exists = Category::where('store_id', $storeId)->where('id', $value)->exists();
                    if (! $exists) {
                        $fail('A categoria selecionada não pertence à sua loja.');
                    }
                }
            }],
            'description' => ['nullable', 'string'],
            'price' => ['nullable', 'numeric', 'between:0,999999.99'],
            'cost_price' => ['nullable', 'numeric', 'between:0,999999.99'],
            'stock_quantity' => ['nullable', 'integer', 'min:0'],
            'min_stock' => ['nullable', 'integer', 'min:0'],
            'unit' => ['nullable', 'string', 'max:20'],
            'track_stock' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'channel' => ['nullable', 'string', 'in:both,pos_only,delivery_only'],
        ]);

        $barcode = $validated['barcode'];

        $action = null;
        $product = null;
        DB::transaction(function () use ($storeId, $validated, $barcode, $request, &$action, &$product): void {
            $product = Product::where('store_id', $storeId)
                ->where('barcode', $barcode)
                ->first();

            $campos = array_filter($validated, fn ($v) => ! is_null($v), ARRAY_FILTER_USE_BOTH);
            unset($campos['barcode']);

            if ($product) {
                if (! empty($campos)) {
                    $product->fill($campos);
                    $product->save();
                }
                $action = 'updated';
            } else {
                $campos['store_id'] = $storeId;
                $campos['barcode'] = $barcode;
                $campos['name'] = $campos['name'] ?? 'Produto '.$barcode;
                $campos['sku'] = $campos['sku'] ?? 'PRD-'.strtoupper(Str::random(8));
                $campos['price'] = $campos['price'] ?? 0;
                $campos['cost_price'] = $campos['cost_price'] ?? 0;
                $campos['stock_quantity'] = $campos['stock_quantity'] ?? 0;
                $campos['min_stock'] = $campos['min_stock'] ?? 5;
                $campos['unit'] = $campos['unit'] ?? 'un';
                $campos['track_stock'] = $campos['track_stock'] ?? true;
                $campos['is_active'] = $campos['is_active'] ?? true;
                $campos['channel'] = $campos['channel'] ?? 'both';

                $product = Product::create($campos);

                if ($product->track_stock && $product->stock_quantity > 0) {
                    StockMovement::create([
                        'store_id' => $storeId,
                        'product_id' => $product->id,
                        'type' => 'in',
                        'quantity' => (int) $product->stock_quantity,
                        'previous_stock' => 0,
                        'new_stock' => (int) $product->stock_quantity,
                        'reason' => 'Cadastro por código de barras (API)',
                        'reference' => $product->sku,
                        'user_id' => $request->user()?->id,
                    ]);
                }
                $action = 'created';
            }
        });

        $product = Product::where('store_id', $storeId)
            ->where('id', $product->id)
            ->with(['category', 'images', 'primaryImage', 'complementGroups.complements.images'])
            ->first();

        return response()->json([
            'message' => $action === 'created'
                ? 'Produto adicionado pelo código de barras com sucesso.'
                : 'Produto já existia e foi atualizado com os dados informados.',
            'acao' => $action,
            'produto' => new ProductResource($product),
        ], $action === 'created' ? 201 : 200);
    }

    /**
     * Atualiza a quantidade de estoque de um produto pelo código de barras.
     *
     * Recebe: { type: 'in'|'out'|'adjustment', quantity: int, reason?: string }
     */
    public function updateStockByBarcode(Request $request, string $barcode)
    {
        $storeId = $request->user()->store_id;
        $userId = $request->user()?->id;

        $validated = $request->validate([
            'type' => ['required', 'in:in,out,adjustment'],
            'quantity' => ['required', 'integer', 'min:1'],
            'reason' => ['nullable', 'string', 'max:200'],
        ]);

        $product = Product::where('store_id', $storeId)
            ->where('barcode', $barcode)
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produto não encontrado para este código de barras na sua loja.',
                'exists' => false,
            ], 404);
        }

        $result = DB::transaction(function () use ($product, $validated, $userId): array {
            $locked = Product::where('store_id', $product->store_id)->lockForUpdate()->findOrFail($product->id);
            $previous = (int) $locked->stock_quantity;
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

            $movement = StockMovement::create([
                'store_id' => $product->store_id,
                'product_id' => $locked->id,
                'type' => $validated['type'],
                'quantity' => $delta,
                'previous_stock' => $previous,
                'new_stock' => $newStock,
                'reason' => $validated['reason'] ?: 'Ajuste de estoque por código de barras (API)',
                'reference' => 'API_BARCODE',
                'user_id' => $userId,
            ]);

            return [
                'previous' => $previous,
                'movement' => $movement,
            ];
        });

        $product->refresh();

        return response()->json([
            'message' => 'Estoque atualizado com sucesso.',
            'produto' => new ProductResource($product),
            'movimento' => [
                'tipo' => $validated['type'],
                'quantidade' => (int) $validated['quantity'],
                'estoque_anterior' => $result['previous'],
                'estoque_atual' => (int) $product->stock_quantity,
            ],
        ]);
    }

    /**
     * Sincroniza produtos em lote pelo código de barras (cria ou atualiza).
     */
    public function sync(Request $request)
    {
        $storeId = $request->user()->store_id;

        $data = $request->validate([
            'produtos' => ['required', 'array', 'max:'.self::MAX_BATCH],
            'produtos.*.client_id' => ['nullable', 'string', 'max:100'],
            'produtos.*.barcode' => ['required', 'string', 'max:64'],
            'produtos.*.name' => ['nullable', 'string', 'max:255'],
            'produtos.*.sku' => ['nullable', 'string', 'max:64'],
            'produtos.*.description' => ['nullable', 'string'],
            'produtos.*.category_id' => ['nullable', 'integer', function ($attribute, $value, $fail) use ($storeId) {
                if ($value !== null && ! Category::where('store_id', $storeId)->where('id', $value)->exists()) {
                    $fail('A categoria selecionada não pertence à sua loja.');
                }
            }],
            'produtos.*.price' => ['nullable', 'numeric', 'between:0,999999.99'],
            'produtos.*.cost_price' => ['nullable', 'numeric', 'between:0,999999.99'],
            'produtos.*.stock_quantity' => ['nullable', 'integer', 'min:0'],
            'produtos.*.min_stock' => ['nullable', 'integer', 'min:0'],
            'produtos.*.unit' => ['nullable', 'string', 'max:20'],
            'produtos.*.track_stock' => ['nullable', 'boolean'],
            'produtos.*.is_active' => ['nullable', 'boolean'],
            'produtos.*.updated_at' => ['nullable', 'date'],
        ], [
            'produtos.required' => 'Informe a lista de produtos.',
            'produtos.array' => 'A lista de produtos deve ser um array.',
            'produtos.max' => 'Máximo de '.self::MAX_BATCH.' produtos por envio.',
            'produtos.*.barcode.required' => 'O código de barras é obrigatório em cada produto.',
        ]);

        $resultados = [];

        DB::transaction(function () use ($storeId, $data, &$resultados) {
            foreach ($data['produtos'] as $item) {
                $barcode = $item['barcode'];

                $produto = Product::where('store_id', $storeId)
                    ->where('barcode', $barcode)
                    ->first();

                $campos = $this->camposProduto($item);

                if ($produto) {
                    $preenchidos = array_filter(
                        $campos,
                        fn ($v) => ! is_null($v),
                        ARRAY_FILTER_USE_BOTH
                    );
                    if (! empty($preenchidos)) {
                        $produto->fill($preenchidos);
                        $produto->save();
                    }
                    $action = 'updated';
                } else {
                    $campos['store_id'] = $storeId;
                    $campos['barcode'] = $barcode;
                    $campos['name'] = $campos['name'] ?? 'Produto '.$barcode;
                    $campos['price'] = $campos['price'] ?? 0;
                    $campos['cost_price'] = $campos['cost_price'] ?? 0;
                    $campos['stock_quantity'] = $campos['stock_quantity'] ?? 0;
                    $campos['unit'] = $campos['unit'] ?? 'un';
                    $campos['is_active'] = $campos['is_active'] ?? true;
                    $campos['track_stock'] = $campos['track_stock'] ?? true;

                    $produto = Product::create($campos);
                    $action = 'created';
                }

                $resultados[] = [
                    'client_id' => $item['client_id'] ?? null,
                    'id' => $produto->id,
                    'barcode' => $produto->barcode,
                    'action' => $action,
                    'updated_at' => $produto->updated_at,
                ];
            }
        });

        return response()->json([
            'message' => count($data['produtos']).' produto(s) processado(s).',
            'total_enviado' => count($data['produtos']),
            'total_processado' => count($resultados),
            'produtos' => $resultados,
        ]);
    }

    /**
     * Puxa produtos atualizados da loja (usado pelo app para baixar catálogo).
     */
    public function pull(Request $request)
    {
        $storeId = $request->user()->store_id;
        $since = $request->query('since');

        $query = Product::where('store_id', $storeId)
            ->with(['category', 'images'])
            ->orderBy('updated_at', 'asc');

        if ($since) {
            $query->where('updated_at', '>', $since);
        }

        $produtos = $query->limit(500)->get();

        return response()->json([
            'produtos' => ProductResource::collection($produtos),
            'total' => $produtos->count(),
            'ultima_atualizacao' => $produtos->max('updated_at'),
            'mais_resultados' => $produtos->count() === 500,
        ]);
    }

    private function camposProduto(array $item): array
    {
        $permitidos = [
            'name', 'sku', 'description', 'category_id',
            'price', 'cost_price', 'stock_quantity', 'min_stock',
            'unit', 'track_stock', 'is_active',
        ];

        $campos = [];
        foreach ($permitidos as $campo) {
            if (array_key_exists($campo, $item)) {
                $campos[$campo] = $item[$campo];
            }
        }

        return $campos;
    }
}
