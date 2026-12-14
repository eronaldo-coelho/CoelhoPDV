<?php

namespace App\Services\Payments;

use App\Models\Store;
use App\Models\StorePaymentConfig;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

class MercadoPagoPixAdapter implements PixGatewayInterface
{
    public function createPixCharge(
        Store $store,
        float $amount,
        string $referenceId,
        string $description,
        array $customerData = []
    ): PixChargeDTO {
        $config = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->where('is_active', true)
            ->first();

        if (! $config || ! $config->mp_access_token) {
            throw new RuntimeException('Mercado Pago não configurado ou inativo para esta loja.');
        }

        $accessToken = $this->ensureValidToken($config);

        $notificationUrl = (string) config(
            'services.mercadopago.webhook_url',
            'https://coelhopdv.coelhovps.com.br/mercadopago/webhook'
        );

        $response = Http::withToken($accessToken)
            ->withHeaders([
                'X-Idempotency-Key' => (string) Str::uuid(),
                'Content-Type' => 'application/json',
            ])
            ->timeout(15)
            ->post('https://api.mercadopago.com/v1/payments', [
                'transaction_amount' => round($amount, 2),
                'description' => $description,
                'payment_method_id' => 'pix',
                'external_reference' => $referenceId,
                'notification_url' => $notificationUrl,
                'payer' => [
                    'email' => $customerData['email'] ?? $store->email ?? 'consumidor@coelhopdv.com.br',
                ],
            ]);

        if (! $response->successful()) {
            $msg = $response->json('message') ?? $response->body();
            throw new RuntimeException('Erro ao criar cobrança Pix no Mercado Pago: '.$msg);
        }

        $data = $response->json();
        $txData = $data['point_of_interaction']['transaction_data'] ?? [];

        return new PixChargeDTO(
            provider: 'mercadopago',
            externalPaymentId: (string) ($data['id'] ?? ''),
            qrCodeBase64: (string) ($txData['qr_code_base64'] ?? ''),
            copyPaste: (string) ($txData['qr_code'] ?? ''),
        );
    }

    public function cancelPixCharge(Store $store, string $paymentId): void
    {
        $config = StorePaymentConfig::query()
            ->where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->first();

        if (! $config || ! $config->mp_access_token) {
            throw new RuntimeException('A configuração Mercado Pago desta cobrança não está disponível para cancelamento.');
        }

        $response = Http::withToken($this->ensureValidToken($config))
            ->timeout(15)
            ->put("https://api.mercadopago.com/v1/payments/{$paymentId}", [
                'status' => 'cancelled',
            ]);

        if (! $response->successful() || $response->json('status') !== 'cancelled') {
            $message = $response->json('message') ?? $response->body();
            throw new RuntimeException('Não foi possível cancelar o Pix pendente no Mercado Pago: '.$message);
        }
    }

    /**
     * Renova o access_token automaticamente se estiver a menos de 7 dias de expirar.
     */
    public function ensureValidToken(StorePaymentConfig $config): string
    {
        if ($config->mp_token_expires_at && $config->mp_token_expires_at->gt(now()->addDays(7))) {
            return (string) $config->mp_access_token;
        }

        if (! $config->mp_refresh_token) {
            return (string) $config->mp_access_token;
        }

        $response = Http::asForm()
            ->timeout(15)
            ->post('https://api.mercadopago.com/oauth/token', [
                'client_id' => config('services.mercadopago.client_id'),
                'client_secret' => config('services.mercadopago.client_secret'),
                'grant_type' => 'refresh_token',
                'refresh_token' => $config->mp_refresh_token,
            ]);

        if (! $response->successful()) {
            return (string) $config->mp_access_token;
        }

        $tokenData = $response->json();
        $config->update([
            'mp_access_token' => $tokenData['access_token'],
            'mp_refresh_token' => $tokenData['refresh_token'] ?? $config->mp_refresh_token,
            'mp_token_expires_at' => now()->addSeconds((int) ($tokenData['expires_in'] ?? 15552000)),
        ]);

        return (string) $tokenData['access_token'];
    }
}
