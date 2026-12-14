<?php

namespace App\Services\Payments;

use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\KitchenTicket;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Models\TableSession;
use App\Services\OrderService;
use App\Services\TablePixSettlementService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class MercadoPagoPointService
{
    public function __construct(
        private readonly MercadoPagoPixAdapter $tokenProvider,
        private readonly TablePixSettlementService $tableSettlement,
        private readonly OrderService $orderService,
    ) {}

    /** @return array<int, array{id: string, name: string, operating_mode: string}> */
    public function listTerminals(Store $store): array
    {
        $config = $this->activeConfig($store);
        $response = Http::withToken($this->tokenProvider->ensureValidToken($config))
            ->connectTimeout(3)
            ->timeout(10)
            ->get('https://api.mercadopago.com/terminals/v1/list');

        if (! $response->successful()) {
            throw new RuntimeException('Não foi possível carregar as maquininhas da conta Mercado Pago.');
        }

        $terminals = $response->json('terminals', []);
        if (! is_array($terminals)) {
            return [];
        }

        $available = [];
        foreach ($terminals as $index => $terminal) {
            if (! is_array($terminal)
                || ($terminal['status'] ?? null) !== 'active'
                || empty($terminal['id'])) {
                continue;
            }

            $available[] = [
                'id' => (string) $terminal['id'],
                'name' => (string) ($terminal['name'] ?? $terminal['display_name'] ?? 'Maquininha '.($index + 1)),
                'operating_mode' => (string) ($terminal['operating_mode'] ?? ''),
            ];
        }

        return $available;
    }

    /** @param array<int, string> $terminalIds */
    public function enableIntegratedMode(Store $store, array $terminalIds): void
    {
        if ($terminalIds === []) {
            return;
        }

        $config = $this->activeConfig($store);
        $response = Http::withToken($this->tokenProvider->ensureValidToken($config))
            ->connectTimeout(3)
            ->timeout(10)
            ->patch('https://api.mercadopago.com/terminals/v1/setup', [
                'terminals' => array_map(
                    static fn (string $terminalId): array => [
                        'id' => $terminalId,
                        'operating_mode' => 'PDV',
                    ],
                    $terminalIds,
                ),
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Não foi possível preparar as maquininhas selecionadas. Tente novamente.');
        }
    }

    public function assignedTerminal(Store $store, string $channel): ?string
    {
        $config = StorePaymentConfig::query()
            ->where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->where('is_active', true)
            ->first();

        if (! $config) {
            return null;
        }

        $assignments = $config->point_terminal_assignments ?? [];
        $terminalId = $assignments[$channel] ?? null;

        return is_string($terminalId) && $terminalId !== '' ? $terminalId : null;
    }

    public function createTransaction(Order $order, string $channel, string $terminalId, ?float $amount = null): PaymentTransaction
    {
        $store = Store::query()->findOrFail($order->store_id);
        $amount ??= (float) $order->total;

        try {
            $config = $this->activeConfig($store);
            if ($this->assignedTerminal($store, $channel) !== $terminalId) {
                throw new RuntimeException('A maquininha selecionada não está configurada para este atendimento.');
            }

            $terminal = collect($this->listTerminals($store))->firstWhere('id', $terminalId);
            if (! $terminal) {
                throw new RuntimeException('A maquininha configurada não está disponível. Confira as Formas de Pagamento.');
            }
            if ($terminal['operating_mode'] !== 'PDV') {
                throw new RuntimeException('A maquininha precisa ser preparada para integração. Salve novamente as Formas de Pagamento.');
            }
        } catch (\Throwable $exception) {
            $this->orderService->cancelUnpaidOrderAndRestoreStock($order);
            if ($exception instanceof RuntimeException) {
                throw $exception;
            }

            throw new RuntimeException('Não foi possível validar a maquininha configurada.', previous: $exception);
        }

        $idempotencyKey = (string) Str::uuid();
        $transaction = PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => $channel,
            'provider' => 'mercadopago',
            'billing_type' => 'POINT',
            'amount' => $amount,
            'status' => 'PENDING',
            'metadata' => [
                'idempotency_key' => $idempotencyKey,
                'terminal_id' => $terminalId,
            ],
        ]);

        try {
            $response = Http::withToken($this->tokenProvider->ensureValidToken($config))
                ->withHeaders(['X-Idempotency-Key' => $idempotencyKey])
                ->connectTimeout(3)
                ->timeout(15)
                ->retry([100, 300])
                ->post('https://api.mercadopago.com/v1/orders', [
                    'type' => 'point',
                    'processing_mode' => 'automatic',
                    'total_amount' => number_format($amount, 2, '.', ''),
                    'external_reference' => 'coelho-point-'.$transaction->id,
                    'description' => "Pedido {$order->code}",
                    'transactions' => [
                        'payments' => [
                            ['amount' => number_format($amount, 2, '.', '')],
                        ],
                    ],
                    'config' => [
                        'point' => ['terminal_id' => $terminalId],
                    ],
                ]);

            if ($response->serverError() || $response->status() === 429) {
                return $transaction->fresh();
            }

            if (! $response->successful()) {
                throw new RuntimeException('Não foi possível enviar o pedido à maquininha.');
            }

            if (! $response->json('id')) {
                return $transaction->fresh();
            }

            $transaction->update(['external_payment_id' => (string) $response->json('id')]);
            $order->update(['status' => 'pending', 'amount_paid' => 0]);

            return $transaction->fresh();
        } catch (ConnectionException) {
            return $transaction->fresh();
        } catch (\Throwable $exception) {
            $transaction->update(['status' => 'FAILED']);
            $this->orderService->cancelUnpaidOrderAndRestoreStock($order);

            if ($exception instanceof RuntimeException) {
                throw $exception;
            }

            throw new RuntimeException('Não foi possível iniciar o pagamento na maquininha.', previous: $exception);
        }
    }

    public function createTableTransaction(TableSession $session, int $userId, float $discount, float $tip): PaymentTransaction
    {
        $session = TableSession::query()
            ->where('store_id', $session->store_id)
            ->lockForUpdate()
            ->findOrFail($session->id);

        if (! in_array($session->status, [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING], true)) {
            throw ValidationException::withMessages(['session' => 'A comanda já foi encerrada.']);
        }

        $terminalId = $this->assignedTerminal($session->store, 'salao');
        if (! $terminalId) {
            throw ValidationException::withMessages(['session' => 'Configure uma maquininha para o salão em Formas de Pagamento.']);
        }

        $existingPendingTransaction = PaymentTransaction::query()
            ->where('store_id', $session->store_id)
            ->where('channel', 'salao')
            ->where('status', 'PENDING')
            ->whereHas('order', fn ($orders) => $orders->where('table_session_id', $session->id))
            ->latest('id')
            ->first();

        if ($existingPendingTransaction) {
            if ($existingPendingTransaction->billing_type === 'POINT') {
                return $existingPendingTransaction;
            }

            throw ValidationException::withMessages(['session' => 'Há um pagamento pendente nesta comanda. Resolva-o antes de iniciar outro.']);
        }

        $session->load(['tickets' => fn ($tickets) => $tickets
            ->where('status', '!=', KitchenTicket::STATUS_CANCELLED)
            ->with('items')]);
        $ticketItems = $session->tickets->flatMap(fn (KitchenTicket $ticket) => $ticket->items);
        $subtotal = round((float) $ticketItems->sum('total_price'), 2);
        $discount = min(max(0, $discount), $subtotal);
        $amount = round(max(0, $subtotal - $discount + max(0, $tip)), 2);

        if ($ticketItems->isEmpty() || $amount <= 0) {
            throw ValidationException::withMessages(['session' => 'Não há saldo pendente para cobrar nesta comanda.']);
        }

        $order = Order::create([
            'store_id' => $session->store_id,
            'table_session_id' => $session->id,
            'code' => '#CP-'.(((int) Order::withoutGlobalScopes()->max('id')) + 1001),
            'user_id' => $userId,
            'channel' => 'salao',
            'status' => 'pending',
            'payment_method' => 'mercadopago_point',
            'subtotal' => $subtotal,
            'discount' => $discount,
            'delivery_fee' => 0,
            'total' => round($subtotal - $discount, 2),
            'amount_paid' => 0,
            'change_amount' => 0,
            'notes' => "Pagamento da comanda #{$session->id}",
        ]);

        foreach ($ticketItems as $ticketItem) {
            $order->items()->create([
                'product_id' => $ticketItem->product_id,
                'product_name' => $ticketItem->product_name,
                'complements' => $ticketItem->complements,
                'quantity' => $ticketItem->quantity,
                'unit_price' => $ticketItem->unit_price,
                'total_price' => $ticketItem->total_price,
            ]);
        }

        return $this->createTransaction($order, 'salao', $terminalId, $amount);
    }

    public function cancel(PaymentTransaction $transaction): string
    {
        if ($transaction->billing_type !== 'POINT' || $transaction->status !== 'PENDING' || ! $transaction->external_payment_id) {
            return $transaction->status;
        }

        $config = StorePaymentConfig::query()
            ->where('store_id', $transaction->store_id)
            ->where('provider', 'mercadopago')
            ->first();
        if (! $config) {
            throw new RuntimeException('Não foi possível cancelar este pagamento.');
        }

        $idempotencyKey = (string) Str::uuid();
        try {
            $response = Http::withToken($this->tokenProvider->ensureValidToken($config))
                ->withHeaders([
                    'X-Idempotency-Key' => $idempotencyKey,
                    'X-Allow-Cancelable-Status' => 'at_terminal,created',
                ])
                ->connectTimeout(3)
                ->timeout(10)
                ->post('https://api.mercadopago.com/v1/orders/'.$transaction->external_payment_id.'/cancel');
        } catch (\Throwable $exception) {
            throw new RuntimeException('Não foi possível confirmar o cancelamento agora.', previous: $exception);
        }

        if (! $response->successful()) {
            throw new RuntimeException('A maquininha não confirmou o cancelamento. Verifique o status antes de tentar novamente.');
        }

        if ($response->json('status') !== 'canceled') {
            return 'PENDING';
        }

        DB::transaction(function () use ($transaction): void {
            $lockedTransaction = PaymentTransaction::withoutGlobalScopes()
                ->where('store_id', $transaction->store_id)
                ->lockForUpdate()
                ->findOrFail($transaction->id);

            if ($lockedTransaction->status !== 'PENDING') {
                return;
            }

            $lockedTransaction->update(['status' => 'CANCELLED']);
            if ($lockedTransaction->order_id) {
                $order = Order::withoutGlobalScopes()
                    ->where('store_id', $lockedTransaction->store_id)
                    ->find($lockedTransaction->order_id);
                if ($order) {
                    $this->orderService->cancelUnpaidOrderAndRestoreStock($order);
                }
            }
        });

        return 'CANCELLED';
    }

    /** @return array<string, mixed> */
    public function fetchOrder(PaymentTransaction $transaction): array
    {
        $config = StorePaymentConfig::query()
            ->where('store_id', $transaction->store_id)
            ->where('provider', 'mercadopago')
            ->first();

        if (! $config || ! $config->mp_access_token || ! $transaction->external_payment_id) {
            throw new RuntimeException('O pagamento da maquininha não está disponível.');
        }

        $response = Http::withToken($this->tokenProvider->ensureValidToken($config))
            ->connectTimeout(3)
            ->timeout(10)
            ->get('https://api.mercadopago.com/v1/orders/'.$transaction->external_payment_id);

        if (! $response->successful()) {
            throw new RuntimeException('Não foi possível consultar o pagamento da maquininha.');
        }

        return $response->json();
    }

    /** @return array<string, mixed>|null */
    public function findOrderByReference(PaymentTransaction $transaction): ?array
    {
        $config = StorePaymentConfig::query()
            ->where('store_id', $transaction->store_id)
            ->where('provider', 'mercadopago')
            ->first();

        if (! $config || ! $config->mp_access_token) {
            return null;
        }

        $createdAt = $transaction->created_at ?? now();
        $response = Http::withToken($this->tokenProvider->ensureValidToken($config))
            ->connectTimeout(3)
            ->timeout(10)
            ->get('https://api.mercadopago.com/v1/orders', [
                'begin_date' => $createdAt->copy()->subMinutes(5)->toIso8601String(),
                'end_date' => now()->addMinutes(1)->toIso8601String(),
                'external_reference' => 'coelho-point-'.$transaction->id,
                'type' => 'point',
                'limit' => 10,
            ]);

        if (! $response->successful()) {
            return null;
        }

        $orders = $response->json('elements', $response->json('data', []));
        if (! is_array($orders)) {
            return null;
        }

        foreach ($orders as $order) {
            if (! is_array($order) || ($order['external_reference'] ?? null) !== 'coelho-point-'.$transaction->id) {
                continue;
            }

            if (! empty($order['id'])) {
                $transaction->update(['external_payment_id' => (string) $order['id']]);
            }

            return $order;
        }

        return null;
    }

    /**
     * Synchronize a Point order only after verifying it directly with Mercado Pago.
     *
     * @param  array<string, mixed>  $remoteOrder
     */
    public function synchronize(PaymentTransaction $transaction, array $remoteOrder): string
    {
        if (($remoteOrder['id'] ?? null) !== $transaction->external_payment_id
            || ($remoteOrder['external_reference'] ?? null) !== 'coelho-point-'.$transaction->id) {
            throw new RuntimeException('A confirmação do pagamento não corresponde ao pedido.');
        }

        $remoteStatus = (string) ($remoteOrder['status'] ?? '');
        $status = match ($remoteStatus) {
            'processed' => 'PAID',
            'canceled', 'cancelled' => 'CANCELLED',
            'expired' => 'EXPIRED',
            'refunded' => 'REFUNDED',
            'failed' => 'FAILED',
            default => 'PENDING',
        };

        if ($status === 'PAID') {
            $paidAmount = (float) ($remoteOrder['total_paid_amount'] ?? $remoteOrder['total_amount'] ?? 0);
            if (abs($paidAmount - (float) $transaction->amount) > 0.01) {
                throw new RuntimeException('O valor confirmado pelo Mercado Pago não corresponde ao pedido.');
            }
        }

        DB::transaction(function () use ($transaction, $status): void {
            $lockedTransaction = PaymentTransaction::withoutGlobalScopes()
                ->whereKey($transaction->id)
                ->where('store_id', $transaction->store_id)
                ->lockForUpdate()
                ->first();

            if (! $lockedTransaction || $lockedTransaction->status !== 'PENDING' || $status === 'PENDING') {
                return;
            }

            $lockedTransaction->update([
                'status' => $status,
                'paid_at' => $status === 'PAID' ? now() : null,
            ]);

            if (! $lockedTransaction->order_id) {
                return;
            }

            $order = Order::withoutGlobalScopes()
                ->where('store_id', $lockedTransaction->store_id)
                ->lockForUpdate()
                ->find($lockedTransaction->order_id);

            if (! $order) {
                return;
            }

            if ($status === 'PAID') {
                $order->update([
                    'status' => $lockedTransaction->channel === 'delivery' ? 'pending' : 'completed',
                    'amount_paid' => $lockedTransaction->amount,
                    'payment_method' => 'mercadopago_point',
                ]);

                if ($lockedTransaction->channel === 'pdv') {
                    $register = CashRegister::withoutGlobalScopes()
                        ->where('store_id', $lockedTransaction->store_id)
                        ->where('status', 'open')
                        ->latest('opened_at')
                        ->first();

                    if ($register) {
                        CashMovement::create([
                            'store_id' => $lockedTransaction->store_id,
                            'cash_register_id' => $register->id,
                            'order_id' => $order->id,
                            'user_id' => $order->user_id,
                            'type' => 'sale',
                            'payment_method' => 'mercadopago_point',
                            'amount' => $lockedTransaction->amount,
                            'description' => "Venda na maquininha #{$order->code}",
                        ]);
                    }
                }

                if ($lockedTransaction->channel === 'salao') {
                    $this->tableSettlement->settle($lockedTransaction, $order);
                }

                return;
            }

            if (in_array($status, ['CANCELLED', 'EXPIRED', 'REFUNDED', 'FAILED'], true) && $order->status === 'pending') {
                $this->orderService->cancelUnpaidOrderAndRestoreStock($order);
            }
        });

        return $status;
    }

    private function activeConfig(Store $store): StorePaymentConfig
    {
        $config = StorePaymentConfig::query()
            ->where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->where('is_active', true)
            ->first();

        if (! $config || ! $config->mp_access_token) {
            throw new RuntimeException('Conecte o Mercado Pago para usar as maquininhas.');
        }

        return $config;
    }
}
