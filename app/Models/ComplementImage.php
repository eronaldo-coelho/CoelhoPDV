<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ComplementImage extends Model
{
    use BelongsToStore;

    protected $fillable = ['store_id', 'complement_id', 'image_path', 'sort_order'];

    protected $appends = ['image_url'];

    protected function casts(): array
    {
        return ['sort_order' => 'integer'];
    }

    public function getImageUrlAttribute(): ?string
    {
        return $this->image_path ? '/storage/'.ltrim($this->image_path, '/') : null;
    }

    public function complement(): BelongsTo
    {
        return $this->belongsTo(Complement::class);
    }
}
