<?php

namespace App\Services\Payments;

use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class PaymentOrchestrator
{
    public function __construct(
        private readonly AsaasPixAdapter $asaasAdapter,
        private readonly MercadoPagoPixAdapter $mercadoPagoAdapter,
    ) {}

    public function resolveGateway(Store $store): PixGatewayInterface
    {
        $activeConfig = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->where('is_active', true)
            ->first();

        if (! $activeConfig) {
            throw new RuntimeException('Conecte o Mercado Pago para receber pagamentos Pix.');
        }

        return $this->mercadoPagoAdapter;
    }

    public function createPixTransaction(Order $order, Store $store, string $channel, array $customerData = []): PaymentTransaction
    {
        $gateway = $this->resolveGateway($store);

        $dto = $gateway->createPixCharge(
            store: $store,
            amount: (float) $order->total,
            referenceId: (string) $order->id,
            description: "Pedido {$order->code} - CoelhoPDV",
            customerData: $customerData,
        );

        return PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => $channel,
            'provider' => $dto->provider,
            'billing_type' => 'PIX',
            'asaas_payment_id' => $dto->provider === 'asaas' ? $dto->externalPaymentId : null,
            'external_payment_id' => $dto->externalPaymentId,
            'amount' => $order->total,
            'status' => 'PENDING',
            'pix_qr_code_base64' => $dto->qrCodeBase64,
            'pix_copy_paste' => $dto->copyPaste,
        ]);
    }

    public function cancelPendingTablePix(PaymentTransaction $transaction): void
    {
        DB::transaction(function () use ($transaction): void {
            $lockedTransaction = PaymentTransaction::withoutGlobalScopes()
                ->where('store_id', $transaction->store_id)
                ->lockForUpdate()
                ->findOrFail($transaction->id);

            if ($lockedTransaction->status === 'CANCELLED') {
                return;
            }

            if ($lockedTransaction->channel !== 'salao' || $lockedTransaction->status !== 'PENDING') {
                throw new RuntimeException('Somente cobranças Pix pendentes do Salão podem ser substituídas.');
            }

            $paymentId = $lockedTransaction->external_payment_id ?: $lockedTransaction->asaas_payment_id;
            if (! $paymentId) {
                throw new RuntimeException('A cobrança Pix não possui identificador para cancelamento no provedor.');
            }

            if ($lockedTransaction->billing_type === 'POINT') {
                $status = app(MercadoPagoPointService::class)->cancel($lockedTransaction);
                if ($status !== 'CANCELLED') {
                    throw new RuntimeException('A maquininha não confirmou o cancelamento. Confira o status antes de fechar a conta por outra forma.');
                }

                return;
            }

            $store = Store::query()->findOrFail($lockedTransaction->store_id);
            $gateway = match ($lockedTransaction->provider) {
                'asaas' => $this->asaasAdapter,
                'mercadopago' => $this->mercadoPagoAdapter,
                default => throw new RuntimeException('Provedor Pix desconhecido; não é seguro substituir esta cobrança.'),
            };

            $gateway->cancelPixCharge($store, (string) $paymentId);

            $lockedTransaction->update(['status' => 'CANCELLED']);
            if ($lockedTransaction->order_id) {
                Order::withoutGlobalScopes()
                    ->where('store_id', $lockedTransaction->store_id)
                    ->whereKey($lockedTransaction->order_id)
                    ->update(['status' => 'cancelled']);
            }
        });
    }
}
