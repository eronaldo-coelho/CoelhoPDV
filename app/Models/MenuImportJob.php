<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MenuImportJob extends Model
{
    protected $fillable = [
        'store_id', 'user_id', 'uuid', 'source_url', 'include_complements',
        'status', 'stage', 'message', 'result_summary', 'error', 'claimed_at', 'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'include_complements' => 'boolean',
            'result_summary' => 'array',
            'claimed_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function assets(): HasMany
    {
        return $this->hasMany(MenuImportAsset::class);
    }
}
