<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductImage extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'product_id',
        'image_path',
        'is_primary',
        'sort_order',
        'store_id',
    ];

    protected $appends = ['image_url'];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
        ];
    }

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

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
