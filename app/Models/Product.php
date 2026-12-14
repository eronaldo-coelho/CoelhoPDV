<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\DB;

class Product extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'category_id',
        'name',
        'sku',
        'barcode',
        'description',
        'image_path',
        'price',
        'promotional_price',
        'cost_price',
        'stock_quantity',
        'min_stock',
        'unit',
        'track_stock',
        'is_active',
        'channel',
        'badge_color',
        'video_path',
    ];

    protected $appends = ['image_url'];

    public function getImageUrlAttribute(): ?string
    {
        if (! $this->image_path) {
            return null;
        }
        if (str_starts_with($this->image_path, 'http')) {
            return $this->image_path;
        }

        return '/storage/'.ltrim($this->image_path, '/');
    }

    protected function casts(): array
    {
        return [
            'price' => 'float',
            'promotional_price' => 'float',
            'cost_price' => 'float',
            'stock_quantity' => 'integer',
            'min_stock' => 'integer',
            'track_stock' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function scopeOrderedByCategory(Builder $query): Builder
    {
        $categorySortOrder = DB::table('categories')
            ->select('sort_order')
            ->whereColumn('categories.id', 'products.category_id')
            ->whereColumn('categories.store_id', 'products.store_id');
        $categoryName = DB::table('categories')
            ->select('name')
            ->whereColumn('categories.id', 'products.category_id')
            ->whereColumn('categories.store_id', 'products.store_id');

        return $query
            ->orderByRaw('CASE WHEN products.category_id IS NULL THEN 1 ELSE 0 END')
            ->orderBy($categorySortOrder)
            ->orderBy($categoryName)
            ->orderBy('products.name')
            ->orderBy('products.id');
    }

    public function stockMovements(): HasMany
    {
        return $this->hasMany(StockMovement::class);
    }

    public function tax(): HasOne
    {
        return $this->hasOne(ProductTax::class);
    }

    public function complementGroups(): BelongsToMany
    {
        return $this->belongsToMany(ComplementGroup::class, 'complement_group_product')
            ->withPivot(['is_required', 'min_choices', 'max_choices', 'sort_order'])
            ->withTimestamps()
            ->orderBy('complement_group_product.sort_order')
            ->orderBy('complement_groups.id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order', 'asc')->orderBy('id', 'asc');
    }

    public function primaryImage(): HasOne
    {
        return $this->hasOne(ProductImage::class)->where('is_primary', true);
    }

    public function getVideoUrlAttribute(): ?string
    {
        if (! $this->video_path) {
            return null;
        }
        if (str_starts_with($this->video_path, 'http')) {
            return $this->video_path;
        }

        return '/storage/'.ltrim($this->video_path, '/');
    }
}
