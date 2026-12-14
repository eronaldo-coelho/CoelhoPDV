<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MenuImportAsset extends Model
{
    protected $fillable = ['menu_import_job_id', 'owner_type', 'owner_ref', 'sort_order', 'path'];

    public function job(): BelongsTo
    {
        return $this->belongsTo(MenuImportJob::class, 'menu_import_job_id');
    }
}
