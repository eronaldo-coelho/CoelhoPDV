<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DigitalMenuBanner extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id', 'title', 'image_path', 'source_image_path', 'sort_order', 'is_active',
        'action_type', 'target_product_id', 'target_category_id', 'target_url', 'whatsapp_number',
        'phone_number', 'action_label', 'whatsapp_message', 'display_device', 'starts_at',
        'ends_at', 'design_config',
    ];

    protected $appends = ['image_url', 'source_image_url'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'design_config' => 'array',
        ];
    }

    public function getImageUrlAttribute(): string
    {
        return '/storage/'.ltrim($this->image_path, '/');
    }

    public function getSourceImageUrlAttribute(): ?string
    {
        return $this->source_image_path
            ? '/storage/'.ltrim($this->source_image_path, '/')
            : null;
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'target_product_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'target_category_id');
    }
}
