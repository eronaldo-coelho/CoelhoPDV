<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ComplementGroup extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'name',
        'description',
        'is_required',
        'min_choices',
        'max_choices',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_required' => 'boolean',
            'min_choices' => 'integer',
            'max_choices' => 'integer',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function complements(): HasMany
    {
        return $this->hasMany(Complement::class)->orderBy('sort_order')->orderBy('id');
    }

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'complement_group_product')
            ->withPivot(['is_required', 'min_choices', 'max_choices', 'sort_order'])
            ->withTimestamps();
    }
}
