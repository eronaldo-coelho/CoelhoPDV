<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\DigitalMenuBanner;
use App\Models\Product;
use App\Models\Store;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DigitalMenuBannerController extends Controller
{
    public function index(Request $request): Response
    {
        $store = $request->user()->store;

        return Inertia::render('Settings/DigitalMenuBannersIndex', [
            'banners' => $store->digitalMenuBanners,
        ]);
    }

    public function create(Request $request): Response
    {
        return Inertia::render('Settings/DigitalMenuBanners', [
            ...$this->editorOptions($request->user()->store),
            'banners' => [],
            'creatorMode' => true,
            'banner' => null,
        ]);
    }

    public function edit(Request $request, int $banner): Response
    {
        $store = $request->user()->store;

        return Inertia::render('Settings/DigitalMenuBanners', [
            ...$this->editorOptions($store),
            'banners' => [],
            'creatorMode' => true,
            'banner' => $this->findBanner($store, $banner),
        ]);
    }

    public function uploadPage(Request $request): Response
    {
        return Inertia::render('Settings/DigitalMenuBannerUpload', [
            ...$this->editorOptions($request->user()->store),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $store = $request->user()->store;
        $data = $this->normalizeActionTargets($request->validate($this->rules($store, true), $this->messages()));

        $data['store_id'] = $store->id;
        $data['image_path'] = $request->file('banner')->store('digital-menu/banners', 'public');
        $data['source_image_path'] = $request->file('source_image')->store('digital-menu/banners/source', 'public');
        unset($data['banner'], $data['source_image']);

        DigitalMenuBanner::create($data);

        return back()->with('success', 'Banner criado e adicionado ao Cardápio Digital.');
    }

    public function update(Request $request, int $banner): RedirectResponse
    {
        $store = $request->user()->store;
        $banner = $this->findBanner($store, $banner);
        $data = $this->normalizeActionTargets($request->validate($this->rules($store, false), $this->messages()));

        if ($request->hasFile('source_image') && ! $request->hasFile('banner')) {
            return back()->withErrors(['banner' => 'Envie a imagem final junto com a imagem original.']);
        }

        if ($request->hasFile('banner')) {
            $oldImagePath = $banner->image_path;
            $data['image_path'] = $request->file('banner')->store('digital-menu/banners', 'public');
            Storage::disk('public')->delete($oldImagePath);
        }

        if ($request->hasFile('source_image')) {
            if ($banner->source_image_path) {
                Storage::disk('public')->delete($banner->source_image_path);
            }
            $data['source_image_path'] = $request->file('source_image')->store('digital-menu/banners/source', 'public');
        }

        unset($data['banner'], $data['source_image']);
        $banner->update($data);

        return back()->with('success', 'Banner atualizado com sucesso.');
    }

    public function destroy(Request $request, int $banner): RedirectResponse
    {
        $banner = $this->findBanner($request->user()->store, $banner);
        Storage::disk('public')->delete(array_filter([
            $banner->image_path,
            $banner->source_image_path,
        ]));
        $banner->delete();

        return back()->with('success', 'Banner removido do Cardápio Digital.');
    }

    public function reorder(Request $request): RedirectResponse
    {
        $store = $request->user()->store;
        $data = $request->validate([
            'banner_ids' => ['required', 'array'],
            'banner_ids.*' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('digital_menu_banners', 'id')->where('store_id', $store->id),
            ],
        ]);

        $expectedIds = $store->digitalMenuBanners()->pluck('id')->sort()->values()->all();
        $submittedIds = collect($data['banner_ids'])->sort()->values()->all();

        if ($submittedIds !== $expectedIds) {
            return back()->withErrors(['banner_ids' => 'A ordem enviada não corresponde aos banners desta loja.']);
        }

        DB::transaction(function () use ($data, $store): void {
            foreach ($data['banner_ids'] as $position => $id) {
                $store->digitalMenuBanners()->whereKey($id)->update(['sort_order' => $position]);
            }
        });

        return back()->with('success', 'Ordem dos banners atualizada.');
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private function rules(Store $store, bool $creating): array
    {
        return [
            'title' => ['required', 'string', 'max:120'],
            'banner' => [$creating ? 'required' : 'nullable', 'image', 'max:8192'],
            'source_image' => [$creating ? 'required' : 'nullable', 'image', 'max:8192'],
            'sort_order' => ['required', 'integer', 'min:0', 'max:65535'],
            'is_active' => ['required', 'boolean'],
            'action_type' => ['required', Rule::in(['none', 'product', 'url', 'whatsapp', 'phone', 'category'])],
            'target_product_id' => [
                'nullable', 'required_if:action_type,product', 'integer',
                Rule::exists('products', 'id')->where(fn (Builder $query) => $query
                    ->where('store_id', $store->id)
                    ->where('is_active', true)
                    ->whereIn('channel', ['both', 'delivery_only'])),
            ],
            'target_category_id' => [
                'nullable', 'required_if:action_type,category', 'integer',
                Rule::exists('categories', 'id')->where('store_id', $store->id),
            ],
            'target_url' => ['nullable', 'required_if:action_type,url', 'url:http,https', 'max:2048'],
            'whatsapp_number' => ['nullable', 'required_if:action_type,whatsapp', 'string', 'regex:/^[0-9+().\\s-]{8,30}$/'],
            'phone_number' => ['nullable', 'required_if:action_type,phone', 'string', 'regex:/^[0-9+().\\s-]{8,30}$/'],
            'action_label' => ['nullable', 'string', 'max:80'],
            'whatsapp_message' => ['nullable', 'string', 'max:500'],
            'display_device' => ['required', Rule::in(['all', 'mobile', 'desktop'])],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'design_config' => ['required', 'array'],
            'design_config.width' => ['required', 'integer', 'min:320', 'max:2400'],
            'design_config.height' => ['required', 'integer', 'min:120', 'max:1600'],
            'design_config.rotation' => ['required', 'numeric', 'min:-180', 'max:180'],
            'design_config.fit' => ['required', Rule::in(['cover', 'contain', 'stretch'])],
            'design_config.background' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'design_config.overlay_opacity' => ['required', 'numeric', 'min:0', 'max:0.8'],
            'design_config.headline' => ['nullable', 'string', 'max:100'],
            'design_config.subtitle' => ['nullable', 'string', 'max:150'],
            'design_config.text_color' => ['required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'design_config.font_size' => ['required', 'integer', 'min:16', 'max:180'],
            'design_config.text_align' => ['required', Rule::in(['left', 'center', 'right'])],
            'design_config.text_position' => ['required', Rule::in(['top', 'center', 'bottom'])],
            'design_config.cta_label' => ['nullable', 'string', 'max:40'],
        ];
    }

    private function findBanner(Store $store, int $bannerId): DigitalMenuBanner
    {
        return $store->digitalMenuBanners()->whereKey($bannerId)->firstOrFail();
    }

    /**
     * @return array{products: Collection, categories: Collection}
     */
    private function editorOptions(Store $store): array
    {
        return [
            'products' => Product::query()
                ->where('is_active', true)
                ->whereIn('channel', ['both', 'delivery_only'])
                ->orderBy('name')
                ->get(['id', 'name', 'price']),
            'categories' => Category::query()
                ->where('store_id', $store->id)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name']),
        ];
    }

    /**
     * @return array<string, string>
     */
    private function messages(): array
    {
        return [
            'target_url.required_if' => 'Informe o endereço que será aberto ao tocar no banner.',
            'target_url.url' => 'Informe um link válido começando com http:// ou https://.',
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function normalizeActionTargets(array $data): array
    {
        $data['target_product_id'] = $data['action_type'] === 'product' ? ($data['target_product_id'] ?? null) : null;
        $data['target_category_id'] = $data['action_type'] === 'category' ? ($data['target_category_id'] ?? null) : null;
        $data['target_url'] = $data['action_type'] === 'url' ? ($data['target_url'] ?? null) : null;
        $data['whatsapp_number'] = $data['action_type'] === 'whatsapp' ? ($data['whatsapp_number'] ?? null) : null;
        $data['whatsapp_message'] = $data['action_type'] === 'whatsapp' ? ($data['whatsapp_message'] ?? null) : null;
        $data['phone_number'] = $data['action_type'] === 'phone' ? ($data['phone_number'] ?? null) : null;
        $data['action_label'] = $data['action_type'] === 'none' ? null : ($data['action_label'] ?? null);

        return $data;
    }
}
