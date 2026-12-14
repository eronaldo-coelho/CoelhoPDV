<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Crypt;

class StoreFiscalConfig extends Model
{
    protected $fillable = [
        'store_id',
        'cnpj',
        'ie',
        'im',
        'crt',
        'uf',
        'municipio_code',
        'issuer_street',
        'issuer_number',
        'issuer_complement',
        'issuer_neighborhood',
        'issuer_city',
        'issuer_postal_code',
        'regime_tributario',
        'certificate_path',
        'certificate_password_encrypted',
        'csc',
        'csc_id',
        'environment',
        'nfe_model',
        'last_nfe_number',
        'nfe_serie',
        'certificate_expires_at',
        'default_cfop',
        'default_origem',
        'default_csosn_icms',
        'default_cst_icms',
        'default_cst_pis',
        'default_cst_cofins',
        'default_aliquota_icms',
        'default_aliquota_pis',
        'default_aliquota_cofins',
    ];

    protected $casts = [
        'crt' => 'integer',
        'last_nfe_number' => 'integer',
        'nfe_serie' => 'integer',
        'certificate_expires_at' => 'date:Y-m-d',
        'default_aliquota_icms' => 'float',
        'default_aliquota_pis' => 'float',
        'default_aliquota_cofins' => 'float',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function getCertificatePasswordAttribute(): ?string
    {
        if (! $this->certificate_password_encrypted) {
            return null;
        }
        try {
            return Crypt::decryptString($this->certificate_password_encrypted);
        } catch (\Exception $e) {
            return null;
        }
    }

    public function setCertificatePasswordAttribute(?string $value): void
    {
        $this->attributes['certificate_password_encrypted'] = $value ? Crypt::encryptString($value) : null;
    }

    public function isHomologacao(): bool
    {
        return $this->environment === 'homologacao';
    }

    public function getTpAmb(): int
    {
        return $this->isHomologacao() ? 2 : 1;
    }
}
