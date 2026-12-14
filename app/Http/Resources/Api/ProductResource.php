<?php

namespace App\Http\Resources\Api;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'store_id' => $this->store_id,
            'category_id' => $this->category_id,
            'category' => $this->whenLoaded('category', function () {
                return [
                    'id' => $this->category->id,
                    'nome' => $this->category->name,
                    'slug' => $this->category->slug,
                    'cor' => $this->category->color,
                    'icone' => $this->category->icon,
                ];
            }),
            'name' => $this->name,
            'sku' => $this->sku,
            'barcode' => $this->barcode,
            'description' => $this->description,
            'image_url' => $this->image_url,
            'price' => (float) $this->price,
            'promotional_price' => $this->promotional_price !== null ? (float) $this->promotional_price : null,
            'cost_price' => (float) $this->cost_price,
            'stock_quantity' => (int) $this->stock_quantity,
            'min_stock' => (int) $this->min_stock,
            'unit' => $this->unit,
            'track_stock' => (bool) $this->track_stock,
            'is_active' => (bool) $this->is_active,
            'channel' => $this->channel,
            'badge_color' => $this->badge_color,
            'video_path' => $this->video_path,
            'video_url' => $this->video_url,
            'images' => ProductImageResource::collection($this->whenLoaded('images')),
            'primary_image' => $this->whenLoaded('primaryImage', fn () => new ProductImageResource($this->primaryImage)),
            'complement_groups' => $this->whenLoaded('complementGroups', fn () => $this->complementGroups->map(fn ($group) => [
                'id' => $group->id,
                'name' => $group->name,
                'is_required' => (bool) ($group->pivot->is_required ?? $group->is_required),
                'min_choices' => (int) ($group->pivot->min_choices ?? $group->min_choices ?? 0),
                'max_choices' => (int) ($group->pivot->max_choices ?? $group->max_choices ?? 0),
                'complements' => $group->relationLoaded('complements') ? $group->complements->map(fn ($complement) => [
                    'id' => $complement->id,
                    'name' => $complement->name,
                    'description' => $complement->description,
                    'price' => (float) $complement->price,
                    'image_url' => $complement->image_url ?? null,
                    'images' => $complement->relationLoaded('images') ? $complement->images->map(fn ($image) => [
                        'id' => $image->id,
                        'image_url' => $image->image_url,
                        'sort_order' => $image->sort_order,
                    ])->values() : [],
                    'is_active' => (bool) $complement->is_active,
                ])->values() : [],
            ])->values()),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
