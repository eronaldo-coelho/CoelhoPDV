<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StorePrinterConfig extends Model
{
    protected $fillable = [
        'store_id',
        'pdv_printer',
        'delivery_printer',
        'kitchen_printer',
        'paper_width',
        'auto_print',
        'certificate_path',
        'private_key_path',
    ];

    protected $casts = [
        'paper_width' => 'string',
        'auto_print' => 'boolean',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }
}
