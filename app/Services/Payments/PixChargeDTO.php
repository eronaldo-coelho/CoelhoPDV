<?php

namespace App\Services\Payments;

readonly class PixChargeDTO
{
    public function __construct(
        public string $provider,
        public string $externalPaymentId,
        public string $qrCodeBase64,
        public string $copyPaste,
    ) {}
}
