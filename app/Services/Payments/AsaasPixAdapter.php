<?php

namespace App\Services\Payments;

use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Services\AsaasService;
use RuntimeException;

class AsaasPixAdapter implements PixGatewayInterface
{
    public function __construct(private readonly AsaasService $asaas) {}

    public function createPixCharge(
        Store $store,
        float $amount,
        string $referenceId,
        string $description,
        array $customerData = []
    ): PixChargeDTO {
        $config = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'asaas')
            ->where('is_active', true)
            ->first();

        if (! $config || ! $config->asaas_api_key) {
            throw new RuntimeException('Asaas não configurado ou inativo para esta loja.');
        }

        $charge = $this->asaas->createPixCharge(
            $config->asaas_api_key,
            $amount,
            $referenceId,
            $customerData,
            $description
        );

        return new PixChargeDTO(
            provider: 'asaas',
            externalPaymentId: (string) ($charge['payment']['id'] ?? ''),
            qrCodeBase64: (string) ($charge['pix']['encodedImage'] ?? ''),
            copyPaste: (string) ($charge['pix']['payload'] ?? ''),
        );
    }

    public function cancelPixCharge(Store $store, string $paymentId): void
    {
        $config = StorePaymentConfig::query()
            ->where('store_id', $store->id)
            ->where('provider', 'asaas')
            ->first();

        if (! $config || ! $config->asaas_api_key) {
            throw new RuntimeException('A configuração Asaas desta cobrança não está disponível para cancelamento.');
        }

        $this->asaas->cancelPixCharge($config->asaas_api_key, $paymentId);
    }
}
