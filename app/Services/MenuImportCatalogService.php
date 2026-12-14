<?php

namespace App\Services;

use App\Models\Category;
use App\Models\ComplementGroup;
use App\Models\ComplementImage;
use App\Models\MenuImportAsset;
use App\Models\MenuImportJob;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class MenuImportCatalogService
{
    /**
     * @param  array{categories: array<int, array{ref: string, name: string}>, products: array<int, array<string, mixed>>}  $catalog
     * @return array{categories: int, products: int, groups: int, options: int}
     */
    public function import(MenuImportJob $job, array $catalog): array
    {
        $assets = $job->assets()->get();
        $paths = [];

        try {
            $paths = $this->promoteAssets($job, $assets);

            return DB::transaction(function () use ($job, $catalog, $assets, $paths): array {
                $categories = $this->createCategories($job, $catalog['categories'] ?? []);
                $productCount = 0;
                $groupCount = 0;
                $optionCount = 0;

                foreach ($catalog['products'] as $productIndex => $item) {
                    $name = trim((string) ($item['name'] ?? ''));
                    $price = (float) ($item['price'] ?? -1);

                    if ($name === '' || $price < 0) {
                        continue;
                    }

                    $productRef = (string) $item['ref'];
                    $productImagePaths = $this->assetPathsForOwner($assets, $paths, 'product', $productRef, 5);
                    $product = Product::create([
                        'store_id' => $job->store_id,
                        'category_id' => $categories[(string) ($item['category_ref'] ?? '')] ?? null,
                        'name' => Str::limit($name, 255, ''),
                        'sku' => 'MENU-'.Str::upper(Str::substr((string) Str::uuid(), 0, 12)),
                        'description' => filled($item['description'] ?? null) ? Str::limit(trim((string) $item['description']), 2000, '') : null,
                        'price' => $price,
                        'promotional_price' => $this->promotionalPrice($item['promotional_price'] ?? null, $price),
                        'image_path' => $productImagePaths[0] ?? null,
                        'stock_quantity' => 0,
                        'min_stock' => 0,
                        'track_stock' => false,
                        'is_active' => true,
                        'channel' => 'both',
                    ]);

                    foreach ($productImagePaths as $sortOrder => $imagePath) {
                        ProductImage::create([
                            'store_id' => $job->store_id,
                            'product_id' => $product->id,
                            'image_path' => $imagePath,
                            'is_primary' => $sortOrder === 0,
                            'sort_order' => $sortOrder,
                        ]);
                    }

                    $productCount++;

                    foreach (($item['groups'] ?? []) as $groupIndex => $groupData) {
                        $groupName = trim((string) ($groupData['name'] ?? ''));
                        if ($groupName === '') {
                            continue;
                        }

                        $minimum = max(0, (int) ($groupData['min'] ?? 0));
                        $maximum = max($minimum, (int) ($groupData['max'] ?? 1));
                        $group = ComplementGroup::create([
                            'store_id' => $job->store_id,
                            'name' => Str::limit($groupName, 255, ''),
                            'is_required' => $minimum > 0,
                            'min_choices' => $minimum,
                            'max_choices' => $maximum,
                            'sort_order' => $groupIndex,
                            'is_active' => true,
                        ]);

                        $product->complementGroups()->attach($group->id, [
                            'is_required' => $minimum > 0,
                            'min_choices' => $minimum,
                            'max_choices' => $maximum,
                            'sort_order' => $groupIndex,
                        ]);
                        $groupCount++;

                        foreach (($groupData['options'] ?? []) as $optionIndex => $option) {
                            $optionName = trim((string) ($option['name'] ?? ''));
                            if ($optionName === '') {
                                continue;
                            }

                            $optionRef = (string) ($option['ref'] ?? '');
                            $optionPaths = $this->assetPathsForOwner($assets, $paths, 'option', $optionRef, PHP_INT_MAX);
                            $complement = $group->complements()->create([
                                'store_id' => $job->store_id,
                                'name' => Str::limit($optionName, 255, ''),
                                'image_path' => $optionPaths[0] ?? null,
                                'price' => max(0, (float) ($option['price'] ?? 0)),
                                'is_active' => true,
                                'sort_order' => $optionIndex,
                            ]);
                            foreach ($optionPaths as $sortOrder => $imagePath) {
                                ComplementImage::create([
                                    'store_id' => $job->store_id,
                                    'complement_id' => $complement->id,
                                    'image_path' => $imagePath,
                                    'sort_order' => $sortOrder,
                                ]);
                            }
                            $optionCount++;
                        }
                    }
                }

                if ($productCount === 0) {
                    throw new RuntimeException('O cardápio não contém produtos válidos para importar.');
                }

                return [
                    'categories' => count($categories),
                    'products' => $productCount,
                    'groups' => $groupCount,
                    'options' => $optionCount,
                ];
            });
        } catch (\Throwable $exception) {
            foreach (array_unique($paths) as $path) {
                Storage::disk('public')->delete($path);
            }

            throw $exception;
        }
    }

    /** @param array<int, array{ref: string, name: string}> $input
     * @return array<string, int>
     */
    private function createCategories(MenuImportJob $job, array $input): array
    {
        $categoryIds = [];

        foreach ($input as $index => $item) {
            $name = trim((string) ($item['name'] ?? ''));
            if ($name === '') {
                continue;
            }

            $category = Category::withoutGlobalScopes()
                ->where('store_id', $job->store_id)
                ->where('name', $name)
                ->first();

            if (! $category) {
                $slug = Str::slug($name) ?: 'categoria';
                $category = Category::create([
                    'store_id' => $job->store_id,
                    'name' => Str::limit($name, 255, ''),
                    'slug' => Str::limit($slug.'-'.$job->id.'-'.$index, 255, ''),
                    'sort_order' => $index,
                    'is_active' => true,
                ]);
            }

            $categoryIds[(string) $item['ref']] = $category->id;
        }

        return $categoryIds;
    }

    /** @param Collection<int, MenuImportAsset> $assets
     * @return array<int, string>
     */
    private function promoteAssets(MenuImportJob $job, Collection $assets): array
    {
        $paths = [];

        foreach ($assets->groupBy('path') as $stagingPath => $pathAssets) {
            if (! Storage::disk('public')->exists($stagingPath)) {
                continue;
            }

            try {
                $owners = $pathAssets
                    ->map(fn (MenuImportAsset $asset): string => $asset->owner_type.'|'.$asset->owner_ref)
                    ->unique();

                foreach ($owners as $owner) {
                    [$ownerType, $ownerRef] = explode('|', $owner, 2);
                    $directory = $ownerType === 'option' ? 'complements' : 'product_images';
                    $ownerHash = substr(hash('sha256', $ownerRef), 0, 12);
                    $destination = $directory.'/import_'.$job->uuid.'_'.$ownerHash.'_'.basename($stagingPath);
                    if (! Storage::disk('public')->copy($stagingPath, $destination)) {
                        throw new RuntimeException('Não foi possível salvar uma imagem importada.');
                    }
                    $paths[$stagingPath.'|'.$ownerType.'|'.$ownerRef] = $destination;
                }
                Storage::disk('public')->delete($stagingPath);
            } catch (\Throwable $exception) {
                foreach ($paths as $movedPath) {
                    Storage::disk('public')->delete($movedPath);
                }
                throw $exception;
            }
            $paths[$stagingPath] = $destination;
        }

        return $paths;
    }

    /** @param Collection<int, MenuImportAsset> $assets
     * @param  array<string, string>  $paths
     * @return array<int, string>
     */
    private function assetPathsForOwner(Collection $assets, array $paths, string $ownerType, string $ownerRef, int $limit): array
    {
        return $assets
            ->where('owner_type', $ownerType)
            ->where('owner_ref', $ownerRef)
            ->sortBy('sort_order')
            ->pluck('path')
            ->unique()
            ->take($limit)
            ->map(fn (string $path): ?string => $paths[$path.'|'.$ownerType.'|'.$ownerRef] ?? null)
            ->filter()
            ->values()
            ->all();
    }

    private function promotionalPrice(mixed $value, float $price): ?float
    {
        if (! is_numeric($value)) {
            return null;
        }

        $promotionalPrice = (float) $value;

        return $promotionalPrice > 0 && $promotionalPrice < $price ? $promotionalPrice : null;
    }
}
