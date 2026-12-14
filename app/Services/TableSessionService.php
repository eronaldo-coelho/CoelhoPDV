<?php

namespace App\Services;

use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\KitchenTicket;
use App\Models\KitchenTicketItem;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Product;
use App\Models\RestaurantTable;
use App\Models\StockMovement;
use App\Models\TablePayment;
use App\Models\TableSession;
use App\Services\Payments\PaymentOrchestrator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class TableSessionService
{
    public function __construct(
        private readonly OrderService $orderService = new OrderService,
    ) {}

    public function openSession(int $storeId, int $tableId, ?int $waiterId, int $partySize, ?string $notes, ?int $userId, bool $leaveUnassigned = false): TableSession
    {
        return DB::transaction(function () use ($storeId, $tableId, $waiterId, $partySize, $notes, $userId, $leaveUnassigned): TableSession {
            $table = RestaurantTable::query()
                ->where('store_id', $storeId)
                ->lockForUpdate()
                ->findOrFail($tableId);

            $active = TableSession::query()
                ->where('store_id', $storeId)
                ->where('restaurant_table_id', $table->id)
                ->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING])
                ->lockForUpdate()
                ->first();

            if ($active) {
                throw ValidationException::withMessages([
                    'table' => 'Esta mesa já possui uma comanda aberta.',
                ]);
            }

            return TableSession::create([
                'store_id' => $storeId,
                'restaurant_table_id' => $table->id,
                'opened_by_user_id' => $userId,
                'waiter_user_id' => $leaveUnassigned ? null : ($waiterId ?? $userId),
                'party_size' => max(1, $partySize),
                'status' => TableSession::STATUS_OPEN,
                'billing_mode' => TableSession::BILLING_SINGLE,
                'opened_at' => now(),
                'notes' => $notes,
            ]);
        });
    }

    public function submitTicket(TableSession $session, array $items, ?string $notes, ?int $userId): KitchenTicket
    {
        return DB::transaction(function () use ($session, $items, $notes, $userId): KitchenTicket {
            $session = TableSession::query()->lockForUpdate()->findOrFail($session->id);
            if (! $session->isOpen()) {
                throw ValidationException::withMessages([
                    'session' => 'A comanda não está aberta para novos pedidos.',
                ]);
            }

            if ($session->waiter_user_id === null && $userId !== null) {
                $session->waiter_user_id = $userId;
                $session->save();
            }

            $storeId = (int) $session->store_id;
            $sequence = ((int) $session->tickets()->max('sequence')) + 1;

            $ticket = KitchenTicket::create([
                'store_id' => $storeId,
                'table_session_id' => $session->id,
                'sequence' => $sequence,
                'status' => KitchenTicket::STATUS_QUEUED,
                'priority' => 1,
                'notes' => $notes,
                'submitted_at' => now(),
            ]);

            $productIds = collect($items)->pluck('product_id')->unique()->all();
            $products = Product::query()
                ->where('store_id', $storeId)
                ->where('is_active', true)
                ->with([
                    'complementGroups' => fn ($query) => $query
                        ->withoutGlobalScope('store')
                        ->where('complement_groups.is_active', true)
                        ->with([
                            'complements' => fn ($complements) => $complements
                                ->withoutGlobalScope('store')
                                ->where('is_active', true),
                        ]),
                ])
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $requestedQuantities = collect($items)
                ->groupBy('product_id')
                ->map(fn ($productItems): int => (int) $productItems->sum(fn (array $item): int => max(1, (int) ($item['quantity'] ?? 1))));

            foreach ($requestedQuantities as $productId => $quantity) {
                $product = $products->get($productId);
                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => 'Produto não encontrado.',
                    ]);
                }

                if ($product->track_stock && $product->stock_quantity < $quantity) {
                    throw ValidationException::withMessages([
                        'items' => "Estoque insuficiente para {$product->name} (disponível: {$product->stock_quantity}).",
                    ]);
                }
            }

            foreach ($items as $itemIndex => $item) {
                $product = $products->get($item['product_id']);
                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => 'Produto não encontrado.',
                    ]);
                }
                $qty = max(1, (int) ($item['quantity'] ?? 1));
                [$resolvedComplements, $complementsExtra] = $this->orderService->resolveComplements(
                    $product,
                    $item['complements'] ?? [],
                    "items.{$itemIndex}.complements",
                );
                $unitPrice = round((float) $product->price + $complementsExtra, 2);
                KitchenTicketItem::create([
                    'kitchen_ticket_id' => $ticket->id,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'category_name' => $product->category?->name,
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'total_price' => round($unitPrice * $qty, 2),
                    'complements' => $resolvedComplements !== [] ? $resolvedComplements : null,
                    'notes' => $item['notes'] ?? null,
                ]);
            }

            foreach ($requestedQuantities as $productId => $quantity) {
                $product = $products->get($productId);
                if (! $product->track_stock) {
                    continue;
                }

                $previousStock = $product->stock_quantity;
                $newStock = $previousStock - $quantity;
                $product->update(['stock_quantity' => $newStock]);

                StockMovement::create([
                    'store_id' => $storeId,
                    'product_id' => $product->id,
                    'type' => 'sale',
                    'quantity' => -$quantity,
                    'previous_stock' => $previousStock,
                    'new_stock' => $newStock,
                    'reason' => 'Pedido de Mesa',
                    'reference' => "table-ticket:{$ticket->id}",
                    'user_id' => $userId,
                ]);
            }

            return $ticket->load('items');
        });
    }

    public function updateTicketStatus(KitchenTicket $ticket, string $status, ?int $userId): KitchenTicket
    {
        return DB::transaction(function () use ($ticket, $status, $userId): KitchenTicket {
            $ticket = KitchenTicket::query()->lockForUpdate()->findOrFail($ticket->id);
            $ticket->loadMissing('items');

            $allowed = [
                KitchenTicket::STATUS_QUEUED => [KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_CANCELLED],
                KitchenTicket::STATUS_PREPARING => [KitchenTicket::STATUS_READY, KitchenTicket::STATUS_CANCELLED],
                KitchenTicket::STATUS_READY => [KitchenTicket::STATUS_SERVED, KitchenTicket::STATUS_CANCELLED],
                KitchenTicket::STATUS_SERVED => [],
                KitchenTicket::STATUS_CANCELLED => [],
            ];

            if (! in_array($status, $allowed[$ticket->status] ?? [], true)) {
                throw ValidationException::withMessages([
                    'status' => 'Transição de status inválida.',
                ]);
            }

            $ticket->status = $status;
            if ($status === KitchenTicket::STATUS_PREPARING) {
                $ticket->accepted_at = $ticket->accepted_at ?? now();
            }
            if ($status === KitchenTicket::STATUS_READY) {
                $ticket->ready_at = now();
                if ($ticket->order_id !== null) {
                    Order::query()
                        ->where('store_id', $ticket->store_id)
                        ->whereKey($ticket->order_id)
                        ->where('channel', 'delivery')
                        ->where('status', 'preparing')
                        ->update(['status' => 'ready_for_delivery']);
                }
            }
            if ($status === KitchenTicket::STATUS_SERVED) {
                $ticket->served_at = now();
                foreach ($ticket->items as $item) {
                    $item->served_at = $item->served_at ?? now();
                    $item->save();
                }
            }
            if ($status === KitchenTicket::STATUS_CANCELLED) {
                $ticket->cancelled_at = now();
                $reference = "table-ticket:{$ticket->id}";
                $movements = StockMovement::query()
                    ->where('store_id', $ticket->store_id)
                    ->where('reference', $reference)
                    ->where('type', 'sale')
                    ->orderBy('product_id')
                    ->lockForUpdate()
                    ->get();

                foreach ($movements as $movement) {
                    $product = Product::query()
                        ->where('store_id', $ticket->store_id)
                        ->lockForUpdate()
                        ->find($movement->product_id);
                    if (! $product) {
                        continue;
                    }

                    $previousStock = $product->stock_quantity;
                    $restoredQuantity = abs($movement->quantity);
                    $newStock = $previousStock + $restoredQuantity;
                    $product->update(['stock_quantity' => $newStock]);

                    StockMovement::create([
                        'store_id' => $ticket->store_id,
                        'product_id' => $product->id,
                        'type' => 'in',
                        'quantity' => $restoredQuantity,
                        'previous_stock' => $previousStock,
                        'new_stock' => $newStock,
                        'reason' => 'Cancelamento de Pedido de Mesa',
                        'reference' => $reference,
                        'user_id' => $userId,
                    ]);
                }
            }
            $ticket->save();

            return $ticket->fresh(['items']);
        });
    }

    public function closeSession(
        TableSession $session,
        array $payments,
        float $discount,
        ?int $customerId,
        ?int $userId,
        PaymentOrchestrator $paymentOrchestrator,
        float $tip = 0,
    ): Order {
        $pendingPixTransactions = PaymentTransaction::query()
            ->where('store_id', $session->store_id)
            ->where('channel', 'salao')
            ->where('status', 'PENDING')
            ->whereHas('order', fn ($orders) => $orders->where('table_session_id', $session->id))
            ->get();

        foreach ($pendingPixTransactions as $pendingPixTransaction) {
            try {
                $paymentOrchestrator->cancelPendingTablePix($pendingPixTransaction);
            } catch (\Throwable $exception) {
                Log::warning('Failed to replace pending table Pix charge', [
                    'store_id' => $session->store_id,
                    'table_session_id' => $session->id,
                    'transaction_id' => $pendingPixTransaction->id,
                    'exception' => $exception->getMessage(),
                ]);

                throw ValidationException::withMessages([
                    'payments' => 'Não foi possível cancelar o Pix pendente com o provedor. Confira o status do pagamento antes de tentar outra forma de cobrança.',
                ]);
            }
        }

        return DB::transaction(function () use ($session, $payments, $discount, $tip, $customerId, $userId): Order {
            $session = TableSession::query()->lockForUpdate()->findOrFail($session->id);
            if (! in_array($session->status, [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING], true)) {
                throw ValidationException::withMessages([
                    'session' => 'A comanda já foi encerrada.',
                ]);
            }

            $hasPendingPix = PaymentTransaction::query()
                ->where('store_id', $session->store_id)
                ->where('channel', 'salao')
                ->where('status', 'PENDING')
                ->whereHas('order', fn ($orders) => $orders->where('table_session_id', $session->id))
                ->lockForUpdate()
                ->exists();

            if ($hasPendingPix) {
                throw ValidationException::withMessages([
                    'payments' => 'Foi gerado outro Pix para esta comanda durante o fechamento. Atualize os pagamentos e tente novamente.',
                ]);
            }

            if ($session->waiter_user_id === null && $userId !== null) {
                $session->waiter_user_id = $userId;
                $session->save();
            }

            // Consolidate items from all non-cancelled tickets
            $items = [];
            foreach ($session->tickets()->where('status', '!=', KitchenTicket::STATUS_CANCELLED)->get() as $ticket) {
                foreach ($ticket->items as $ti) {
                    $items[] = [
                        'product_id' => $ti->product_id,
                        'quantity' => $ti->quantity,
                        'complements' => $ti->complements,
                    ];
                }
            }

            if (empty($items)) {
                throw ValidationException::withMessages([
                    'items' => 'Não há itens para fechar a comanda.',
                ]);
            }

            $session->status = TableSession::STATUS_SETTLING;
            $session->settling_at = now();
            $session->save();

            $order = $this->orderService->createOrder([
                'store_id' => $session->store_id,
                'customer_id' => $customerId,
                'items' => $items,
                'channel' => 'salao',
                'payment_method' => count($payments) > 1 ? 'misto' : ($payments[0]['method'] ?? 'dinheiro'),
                'discount' => $discount,
                'amount_paid' => (float) collect($payments)->sum('amount') + $tip,
                'table_session_id' => $session->id,
                'register_cash' => false,
                'manage_stock' => false,
            ], $userId);

            foreach ($payments as $payment) {
                TablePayment::create([
                    'store_id' => $session->store_id,
                    'table_session_id' => $session->id,
                    'order_id' => $order->id,
                    'user_id' => $userId,
                    'amount' => (float) $payment['amount'],
                    'method' => $payment['method'],
                    'reference' => $payment['reference'] ?? null,
                    'notes' => $payment['notes'] ?? null,
                    'paid_at' => now(),
                ]);

                $openRegister = CashRegister::where('status', 'open')->latest('opened_at')->first();
                if ($openRegister) {
                    CashMovement::create([
                        'cash_register_id' => $openRegister->id,
                        'order_id' => $order->id,
                        'user_id' => $userId,
                        'type' => 'sale',
                        'payment_method' => $payment['method'],
                        'amount' => (float) $payment['amount'],
                        'description' => "Venda Salão {$order->code}",
                    ]);
                }
            }

            // Registra a gorjeta como pagamento separado quando informada
            if ($tip > 0) {
                TablePayment::create([
                    'store_id' => $session->store_id,
                    'table_session_id' => $session->id,
                    'order_id' => $order->id,
                    'user_id' => $session->waiter_user_id ?? $userId,
                    'amount' => (float) $tip,
                    'method' => 'dinheiro',
                    'reference' => null,
                    'notes' => 'Gorjeta ao garçom',
                    'paid_at' => now(),
                ]);

                $openRegister = CashRegister::where('status', 'open')->latest('opened_at')->first();
                if ($openRegister) {
                    CashMovement::create([
                        'cash_register_id' => $openRegister->id,
                        'order_id' => $order->id,
                        'user_id' => $userId,
                        'type' => 'sale',
                        'payment_method' => 'dinheiro',
                        'amount' => (float) $tip,
                        'description' => "Gorjeta Salão {$order->code}",
                    ]);
                }
            }

            $session->status = TableSession::STATUS_CLOSED;
            $session->closed_at = now();
            $session->save();

            $order->table_session_id = $session->id;
            $order->save();

            return $order->load(['items', 'customer', 'tableSession']);
        });
    }
}
