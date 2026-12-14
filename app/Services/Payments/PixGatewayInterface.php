<?php

namespace App\Services\Payments;

use App\Models\Store;

interface PixGatewayInterface
{
    public function createPixCharge(
        Store $store,
        float $amount,
        string $referenceId,
        string $description,
        array $customerData = []
    ): PixChargeDTO;

    public function cancelPixCharge(Store $store, string $paymentId): void;
}
