<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NfeDocument extends Model
{
    protected $fillable = [
        'store_id',
        'order_id',
        'model',
        'number',
        'series',
        'access_key',
        'protocol',
        'status',
        'xml',
        'xml_authorized',
        'pdf_path',
        'receipt_type',
        'total',
        'error_message',
    ];

    protected $casts = [
        'total' => 'float',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
