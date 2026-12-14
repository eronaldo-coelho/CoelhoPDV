<?php

namespace App\Http\Controllers\Payments;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Customer;
use App\Models\PaymentTransaction;
use App\Models\StorePaymentConfig;
use App\Services\AsaasService;
use App\Services\OrderService;
use App\Services\Payments\PaymentOrchestrator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AsaasPaymentController extends Controller
{
    public function __construct(private readonly AsaasService $asaas) {}

    /**
     * Fluxo 1: Criar subconta Asaas em 1 clique e registrar webhook automaticamente.
     */
    public function createSubaccount(Request $request): JsonResponse
    {
        $store = $request->user()->store;

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'cpfCnpj' => ['required', 'string', 'min:11', 'max:18'],
            'companyType' => ['nullable', 'in:MEI,LIMITED,INDIVIDUAL,ASSOCIATION'],
            'birthDate' => ['nullable', 'date'],
            'mobilePhone' => ['required', 'string', 'min:10', 'max:20'],
            'incomeValue' => ['nullable', 'numeric', 'min:0'],
            'address' => ['required', 'string', 'max:255'],
            'addressNumber' => ['required', 'string', 'max:30'],
            'province' => ['required', 'string', 'max:120'],
            'postalCode' => ['required', 'string', 'min:8', 'max:10'],
        ]);

        $result = $this->asaas->createSubaccount($validated);

        if (! empty($result['already_exists'])) {
            return response()->json([
                'already_exists' => true,
                'message' => $result['message'] ?? 'CPF/CNPJ ou e-mail já cadastrado no Asaas.',
            ], 409);
        }

        $webhookToken = 'whsec_'.Str::random(40);
        $apiKey = $result['apiKey'];

        $this->registerWebhookSafely($apiKey, $webhookToken, $validated['email']);

        StorePaymentConfig::updateOrCreate(
            ['store_id' => $store->id, 'provider' => 'asaas'],
            [
                'asaas_account_id' => $result['id'] ?? null,
                'asaas_wallet_id' => $result['walletId'] ?? null,
                'asaas_api_key' => $apiKey,
                'asaas_webhook_token' => $webhookToken,
                'is_active' => true,
            ]
        );

        return response()->json([
            'connected' => true,
            'message' => 'Pix ativado com sucesso! Você recebeu um e-mail do Asaas para definir sua senha e enviar os documentos no app/painel do Asaas para liberar saques.',
        ]);
    }

    /**
     * Fluxo 2: Conectar conta Asaas existente com apenas 1 campo (API Key).
     */
    public function connectExisting(Request $request): JsonResponse
    {
        $store = $request->user()->store;

        $validated = $request->validate([
            'api_key' => ['required', 'string', 'min:10'],
        ]);

        $apiKey = trim($validated['api_key']);
        $account = $this->asaas->validateApiKey($apiKey);

        $webhookToken = 'whsec_'.Str::random(40);
        $this->registerWebhookSafely($apiKey, $webhookToken, $account['email'] ?? $request->user()->email);

        StorePaymentConfig::updateOrCreate(
            ['store_id' => $store->id, 'provider' => 'asaas'],
            [
                'asaas_account_id' => $account['id'] ?? null,
                'asaas_wallet_id' => $account['walletId'] ?? null,
                'asaas_api_key' => $apiKey,
                'asaas_webhook_token' => $webhookToken,
                'is_active' => true,
            ]
        );

        return response()->json([
            'connected' => true,
            'account_name' => $account['name'] ?? null,
            'message' => 'Conta Asaas conectada e webhook registrado com sucesso!',
        ]);
    }

    /**
     * Registra o webhook no Asaas, ignorando falhas apenas em ambiente local/sandbox.
     */
    private function registerWebhookSafely(string $apiKey, string $webhookToken, ?string $email): void
    {
        try {
            $this->asaas->registerWebhook($apiKey, $webhookToken, null, $email);
        } catch (\Throwable $e) {
            $isSandbox = str_contains((string) config('services.asaas.base_url'), 'sandbox');
            if (app()->isLocal() || $isSandbox) {
                Log::warning('Asaas webhook registration skipped in local/sandbox', [
                    'error' => $e->getMessage(),
                ]);

                return;
            }

            throw $e;
        }
    }

    /**
     * Gera cobrança Pix (PDV ou Delivery) via PaymentOrchestrator (Asaas ou Mercado Pago).
     */
    public function createPixCharge(Request $request, OrderService $orderService, PaymentOrchestrator $orchestrator): JsonResponse
    {
        $store = $request->user()->store;
        $storeId = $store->id;

        $hasActiveProvider = StorePaymentConfig::where('store_id', $storeId)
            ->where('provider', 'mercadopago')
            ->where('is_active', true)
            ->exists();

        if (! $hasActiveProvider) {
            return response()->json([
                'error' => 'Conecte o Mercado Pago para receber pagamentos Pix.',
            ], 422);
        }

        $validated = $request->validate([
            'channel' => ['required', 'in:pdv,delivery'],
            'customer_id' => ['nullable', Rule::exists('customers', 'id')->where('store_id', $storeId)],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'customer_cpf' => ['nullable', 'string', 'min:11', 'max:18'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'delivery_address' => ['nullable', 'string', 'max:255'],
            'delivery_neighborhood' => ['nullable', 'string', 'max:120'],
            'driver_name' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer', 'exists:complements,id'],
        ]);

        if ($validated['channel'] === 'pdv' && ! CashRegister::ensureOpenForStore($request->user()?->store, $request->user()?->id)) {
            return response()->json([
                'error' => 'O caixa está fechado. Abra o caixa antes de realizar vendas.',
            ], 422);
        }

        $customer = ! empty($validated['customer_id'])
            ? Customer::where('store_id', $storeId)->find($validated['customer_id'])
            : null;

        $cleanCpf = ! empty($validated['customer_cpf'])
            ? preg_replace('/\D/', '', $validated['customer_cpf'])
            : null;

        if ($cleanCpf) {
            if ($customer) {
                $customer->update(array_filter([
                    'document' => $cleanCpf,
                    'name' => ! empty($validated['customer_name']) ? trim($validated['customer_name']) : null,
                ]));
            } else {
                $customer = Customer::create([
                    'store_id' => $storeId,
                    'name' => trim((string) ($validated['customer_name'] ?? 'Consumidor Final')),
                    'document' => $cleanCpf,
                    'is_active' => true,
                    'created_by' => $request->user()?->id,
                ]);
                $validated['customer_id'] = $customer->id;
            }
        }

        $orderData = array_merge($validated, [
            'payment_method' => 'pix',
            'status' => 'pending',
            'amount_paid' => 0,
        ]);

        $order = $orderService->createOrder($orderData, $request->user()?->id);
        $order->update(['status' => 'pending', 'amount_paid' => 0]);

        try {
            $transaction = $orchestrator->createPixTransaction($order, $store, $validated['channel'], [
                'name' => $customer?->name ?? 'Consumidor Final',
                'cpfCnpj' => $customer?->document,
                'mobilePhone' => $customer?->phone,
            ]);
        } catch (\RuntimeException $e) {
            $order->delete();
            $msg = $e->getMessage();
            if (str_contains(mb_strtolower($msg), 'cpf') || str_contains(mb_strtolower($msg), 'cnpj')) {
                return response()->json([
                    'requires_customer_cpf' => true,
                    'error' => $msg,
                ], 422);
            }
            throw $e;
        }

        return response()->json([
            'transaction_id' => $transaction->id,
            'order_id' => $order->id,
            'order_code' => $order->code,
            'provider' => $transaction->provider,
            'external_payment_id' => $transaction->external_payment_id,
            'amount' => $transaction->amount,
            'status' => $transaction->status,
            'qr_code_base64' => $transaction->pix_qr_code_base64,
            'copy_paste' => $transaction->pix_copy_paste,
        ]);
    }

    /**
     * Consulta de status em tempo real para polling no PDV / Delivery.
     */
    public function status(PaymentTransaction $transaction): JsonResponse
    {
        return response()->json([
            'transaction_id' => $transaction->id,
            'order_id' => $transaction->order_id,
            'status' => $transaction->status,
            'paid_at' => $transaction->paid_at?->toIso8601String(),
        ]);
    }
}
