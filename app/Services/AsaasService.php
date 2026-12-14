<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class AsaasService
{
    protected string $baseUrl;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) config('services.asaas.base_url', 'https://api.asaas.com/v3'), '/');
    }

    protected function client(string $apiKey): PendingRequest
    {
        return Http::baseUrl($this->baseUrl)
            ->withHeaders([
                'access_token' => $apiKey,
                'Content-Type' => 'application/json',
                'Accept' => 'application/json',
            ])
            ->timeout(15);
    }

    /**
     * Cria uma subconta no Asaas usando a chave mestre do CoelhoPDV.
     *
     * @return array{already_exists?: bool, message?: string, id?: string, walletId?: string, apiKey?: string}
     */
    public function createSubaccount(array $data): array
    {
        $masterKey = (string) config('services.asaas.api_key');
        if ($masterKey === '') {
            throw new RuntimeException('ASAAS_API_KEY mestre não configurada.');
        }

        $cpfCnpj = preg_replace('/\D/', '', (string) $data['cpfCnpj']);

        $payload = [
            'name' => $data['name'],
            'email' => $data['email'],
            'cpfCnpj' => $cpfCnpj,
            'mobilePhone' => preg_replace('/\D/', '', (string) $data['mobilePhone']),
            'incomeValue' => (float) ($data['incomeValue'] ?? 5000),
            'address' => $data['address'],
            'addressNumber' => $data['addressNumber'],
            'province' => $data['province'],
            'postalCode' => preg_replace('/\D/', '', (string) $data['postalCode']),
        ];

        if (strlen($cpfCnpj) === 14) {
            $payload['companyType'] = $data['companyType'] ?? 'MEI';
        } elseif (! empty($data['birthDate'])) {
            $payload['birthDate'] = $data['birthDate'];
        }

        $response = $this->client($masterKey)->post('/accounts', $payload);

        if ($response->successful()) {
            return $response->json();
        }

        $body = $response->json();
        $errors = $body['errors'] ?? [];
        $firstMsg = $errors[0]['description'] ?? $response->body();

        if (
            str_contains(mb_strtolower($firstMsg), 'já existe') ||
            str_contains(mb_strtolower($firstMsg), 'já cadastrado') ||
            str_contains(mb_strtolower($firstMsg), 'já está em uso') ||
            str_contains(mb_strtolower($firstMsg), 'em uso') ||
            str_contains(mb_strtolower($firstMsg), 'already')
        ) {
            return [
                'already_exists' => true,
                'message' => $firstMsg,
            ];
        }

        throw new RuntimeException('Erro ao criar subconta Asaas: '.$firstMsg);
    }

    /**
     * Valida uma chave de API do Asaas consultando /myAccount.
     */
    public function validateApiKey(string $apiKey): array
    {
        $response = $this->client($apiKey)->get('/myAccount');

        if (! $response->successful()) {
            throw new RuntimeException('Chave de API do Asaas inválida ou sem permissão.');
        }

        return $response->json();
    }

    /**
     * Registra o webhook oficial (NON_SEQUENTIAL) na conta/subconta Asaas.
     */
    public function registerWebhook(string $apiKey, string $authToken, ?string $webhookUrl = null, ?string $email = null): array
    {
        $url = $webhookUrl ?: (string) config('services.asaas.webhook_url', 'https://coelhopdv.com.br/api/webhook/asaas');

        $response = $this->client($apiKey)->post('/webhook', [
            'name' => 'CoelhoPDV Webhook',
            'url' => $url,
            'email' => $email ?: 'suporte@coelhopdv.com.br',
            'enabled' => true,
            'interrupted' => false,
            'apiVersion' => 3,
            'authToken' => $authToken,
            'sendType' => 'NON_SEQUENTIAL',
            'events' => [
                'PAYMENT_RECEIVED',
                'PAYMENT_CONFIRMED',
            ],
        ]);

        if (! $response->successful()) {
            $errors = $response->json('errors') ?? [];
            $msg = $errors[0]['description'] ?? $response->body();
            throw new RuntimeException('Erro ao registrar webhook no Asaas: '.$msg);
        }

        return $response->json();
    }

    /**
     * Garante um cliente no Asaas para vincular à cobrança.
     */
    public function ensureCustomer(string $apiKey, array $customerData): string
    {
        $cpfCnpj = preg_replace('/\D/', '', (string) ($customerData['cpfCnpj'] ?? ''));

        if ($cpfCnpj !== '') {
            $search = $this->client($apiKey)->get('/customers', ['cpfCnpj' => $cpfCnpj]);
            if ($search->successful() && ! empty($search->json('data.0.id'))) {
                return $search->json('data.0.id');
            }
        }

        $create = $this->client($apiKey)->post('/customers', [
            'name' => $customerData['name'] ?? 'Consumidor Final',
            'cpfCnpj' => $cpfCnpj !== '' ? $cpfCnpj : null,
            'email' => $customerData['email'] ?? null,
            'mobilePhone' => isset($customerData['mobilePhone'])
                ? preg_replace('/\D/', '', (string) $customerData['mobilePhone'])
                : null,
        ]);

        if (! $create->successful()) {
            $errors = $create->json('errors') ?? [];
            $msg = $errors[0]['description'] ?? $create->body();
            throw new RuntimeException('Erro ao criar cliente no Asaas: '.$msg);
        }

        return $create->json('id');
    }

    /**
     * Cria cobrança Pix no Asaas v3 e obtém QR Code + Copia e Cola.
     *
     * @return array{payment: array, pix: array}
     */
    public function createPixCharge(
        string $apiKey,
        float $value,
        string $externalReference,
        array $customerData = [],
        string $description = 'Pedido CoelhoPDV'
    ): array {
        $asaasCustomerId = $this->ensureCustomer($apiKey, $customerData);

        $paymentResponse = $this->client($apiKey)->post('/payments', [
            'customer' => $asaasCustomerId,
            'billingType' => 'PIX',
            'value' => round($value, 2),
            'dueDate' => now()->toDateString(),
            'externalReference' => $externalReference,
            'description' => $description,
        ]);

        if (! $paymentResponse->successful()) {
            $errors = $paymentResponse->json('errors') ?? [];
            $msg = $errors[0]['description'] ?? $paymentResponse->body();
            throw new RuntimeException('Erro ao criar cobrança Pix no Asaas: '.$msg);
        }

        $payment = $paymentResponse->json();
        $paymentId = $payment['id'];

        $qrResponse = $this->client($apiKey)->get("/payments/{$paymentId}/pixQrCode");

        if (! $qrResponse->successful()) {
            $errors = $qrResponse->json('errors') ?? [];
            $msg = $errors[0]['description'] ?? $qrResponse->body();
            throw new RuntimeException('Erro ao obter QR Code Pix no Asaas: '.$msg);
        }

        return [
            'payment' => $payment,
            'pix' => $qrResponse->json(),
        ];
    }

    public function cancelPixCharge(string $apiKey, string $paymentId): void
    {
        $response = $this->client($apiKey)->delete('/payments/'.$paymentId);

        if (! $response->successful() || ! (bool) $response->json('deleted')) {
            $errors = $response->json('errors') ?? [];
            $message = $errors[0]['description'] ?? $response->body();
            throw new RuntimeException('Não foi possível cancelar o Pix pendente no Asaas: '.$message);
        }
    }
}
