<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StorePaymentConfig extends Model
{
    protected $fillable = [
        'store_id',
        'provider',
        'asaas_account_id',
        'asaas_wallet_id',
        'asaas_api_key',
        'asaas_webhook_token',
        'mp_user_id',
        'mp_access_token',
        'mp_refresh_token',
        'mp_token_expires_at',
        'mp_public_key',
        'pix_enabled',
        'debit_enabled',
        'credit_enabled',
        'cash_enabled',
        'digital_menu_auto_charge',
        'credit_min_amount',
        'credit_max_installments',
        'credit_interest_percent',
        'point_terminal_assignments',
        'is_active',
    ];

    protected $hidden = [
        'asaas_api_key',
        'asaas_webhook_token',
        'mp_access_token',
        'mp_refresh_token',
    ];

    protected function casts(): array
    {
        return [
            'asaas_api_key' => 'encrypted',
            'mp_access_token' => 'encrypted',
            'mp_refresh_token' => 'encrypted',
            'mp_token_expires_at' => 'datetime',
            'is_active' => 'boolean',
            'pix_enabled' => 'boolean',
            'debit_enabled' => 'boolean',
            'credit_enabled' => 'boolean',
            'cash_enabled' => 'boolean',
            'digital_menu_auto_charge' => 'boolean',
            'credit_min_amount' => 'decimal:2',
            'credit_max_installments' => 'integer',
            'credit_interest_percent' => 'decimal:2',
            'point_terminal_assignments' => 'array',
        ];
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }
}
