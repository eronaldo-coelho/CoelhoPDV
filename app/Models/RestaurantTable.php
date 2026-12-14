<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RestaurantTable extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'name',
        'seats',
        'status',
        'sort_order',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'seats' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(TableSession::class);
    }

    public function activeSession(): HasMany
    {
        return $this->hasMany(TableSession::class)->whereIn('status', ['open', 'settling']);
    }
}
