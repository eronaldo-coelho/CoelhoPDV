<?php

namespace App\Services;

use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Models\KitchenTicket;
use App\Models\KitchenTicketItem;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        private readonly CouponService $couponService = new CouponService,
    ) {}

    /**
     * Create an order atomically, optionally updating stock and CRM metrics.
     */
    public function createOrder(array $data, ?int $userId = null): Order
    {
        return DB::transaction(function () use ($data, $userId): Order {
            $channel = $data['channel'] ?? 'pdv';
            $manageStock = (bool) ($data['manage_stock'] ?? true);
            $status = $data['status'] ?? ($channel === 'delivery' ? 'pending' : 'completed');
            $storeId = ! empty($data['store_id']) ? (int) $data['store_id'] : null;

            $productIds = collect($data['items'])->pluck('product_id')->unique()->all();
            $products = Product::query()
                ->when($storeId, fn ($q) => $q->withoutGlobalScope('store')->where('store_id', $storeId))
                ->with([
                    'complementGroups' => fn ($query) => $query
                        ->when($storeId, fn ($q) => $q->withoutGlobalScope('store'))
                        ->where('complement_groups.is_active', true)
                        ->with([
                            'complements' => fn ($complements) => $complements
                                ->when($storeId, fn ($q) => $q->withoutGlobalScope('store'))
                                ->where('is_active', true),
                        ]),
                ])
                ->whereIn('id', $productIds)
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $subtotal = 0.0;
            $preparedItems = [];

            foreach ($data['items'] as $itemIndex => $item) {
                $product = $products->get($item['product_id']);
                $qty = (int) $item['quantity'];

                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => 'Um dos produtos selecionados não foi encontrado.',
                    ]);
                }

                if ($manageStock && $product->track_stock && $product->stock_quantity < $qty) {
                    throw ValidationException::withMessages([
                        'items' => "Estoque insuficiente para {$product->name} (disponível: {$product->stock_quantity}).",
                    ]);
                }

                [$complements, $complementsExtra] = $this->resolveComplements(
                    $product,
                    $item['complements'] ?? [],
                    "items.{$itemIndex}.complements",
                );

                $unitPrice = round($product->price + $complementsExtra, 2);
                $lineTotal = round($unitPrice * $qty, 2);
                $subtotal += $lineTotal;

                $preparedItems[] = [
                    'product' => $product,
                    'complements' => $complements !== [] ? $complements : null,
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'total_price' => $lineTotal,
                ];
            }

            $appliedCoupon = null;
            if (! empty($data['coupon_code'])) {
                $couponResult = $this->couponService->validateAndCalculate(
                    code: (string) $data['coupon_code'],
                    subtotal: $subtotal,
                    channel: $channel,
                    customerId: ! empty($data['customer_id']) ? (int) $data['customer_id'] : null,
                    storeId: ! empty($data['store_id']) ? (int) $data['store_id'] : null,
                    lockForUpdate: true,
                );
                $appliedCoupon = $couponResult['coupon'];
                $discount = $couponResult['discount'];
            } else {
                $discount = min((float) ($data['discount'] ?? 0), $subtotal);
            }
            $deliveryFee = $channel === 'delivery' ? (float) ($data['delivery_fee'] ?? 0) : 0.0;
            $total = max(0, round($subtotal - $discount + $deliveryFee, 2));

            $paymentMethod = $data['payment_method'] ?? 'pix';
            $amountPaid = (float) ($data['amount_paid'] ?? ($status === 'pending' ? 0 : $total));
            if ($status === 'pending') {
                $amountPaid = 0;
            }
            if ($status === 'completed' && $paymentMethod === 'dinheiro' && $amountPaid < $total) {
                throw ValidationException::withMessages([
                    'amount_paid' => 'O valor recebido é menor que o total da venda.',
                ]);
            }

            if ($paymentMethod !== 'dinheiro') {
                $amountPaid = $total;
            }
            $changeAmount = max(0, round($amountPaid - $total, 2));

            $addressSnapshot = $data['delivery_address_snapshot'] ?? null;
            if (! $addressSnapshot && ! empty($data['customer_address_id'])) {
                $address = CustomerAddress::query()
                    ->where('customer_id', $data['customer_id'] ?? 0)
                    ->find($data['customer_address_id']);

                if (! $address) {
                    throw ValidationException::withMessages([
                        'customer_address_id' => 'O endereço selecionado não pertence ao cliente informado.',
                    ]);
                }

                $addressSnapshot = $address->only([
                    'label', 'postal_code', 'state', 'city', 'neighborhood', 'street', 'number',
                    'complement', 'reference', 'latitude', 'longitude', 'delivery_instructions', 'recipient_name',
                ]);
                $streetAndNumber = trim($address->street.', '.$address->number);
                $addressParts = array_filter([
                    $streetAndNumber,
                    $address->complement,
                    $address->neighborhood,
                    trim($address->city.' - '.$address->state),
                    'CEP '.$address->postal_code,
                ]);
                $data['delivery_address'] = implode(' — ', $addressParts);
                $data['delivery_neighborhood'] = $address->neighborhood;
            }

            $nextNumber = ((int) Order::withoutGlobalScopes()->max('id')) + 1001;
            $code = '#CP-'.$nextNumber;

            $orderPayload = [
                'code' => $code,
                'customer_id' => $data['customer_id'] ?? null,
                'user_id' => $userId,
                'driver_id' => $data['driver_id'] ?? null,
                'channel' => $channel,
                'status' => $status,
                'payment_method' => $paymentMethod,
                'subtotal' => $subtotal,
                'discount' => $discount,
                'coupon_id' => $appliedCoupon?->id,
                'coupon_code' => $appliedCoupon?->code,
                'delivery_fee' => $deliveryFee,
                'total' => $total,
                'amount_paid' => $amountPaid,
                'change_amount' => $changeAmount,
                'delivery_address' => $data['delivery_address'] ?? null,
                'delivery_neighborhood' => $data['delivery_neighborhood'] ?? null,
                'delivery_address_snapshot' => $addressSnapshot,
                'driver_name' => $data['driver_name'] ?? null,
                'notes' => $data['notes'] ?? null,
            ];
            if ($storeId) {
                $orderPayload['store_id'] = $storeId;
            }

            $order = Order::create($orderPayload);

            if ($appliedCoupon) {
                $this->couponService->redeem($appliedCoupon, $order, $discount);
            }

            foreach ($preparedItems as $item) {
                /** @var Product $product */
                $product = $item['product'];

                $order->items()->create([
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'complements' => $item['complements'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'total_price' => $item['total_price'],
                ]);

                if ($manageStock && $product->track_stock) {
                    $previous = $product->stock_quantity;
                    $newStock = max(0, $previous - $item['quantity']);
                    $product->update(['stock_quantity' => $newStock]);

                    StockMovement::create([
                        'store_id' => $order->store_id,
                        'product_id' => $product->id,
                        'type' => 'sale',
                        'quantity' => -$item['quantity'],
                        'previous_stock' => $previous,
                        'new_stock' => $newStock,
                        'reason' => $channel === 'delivery' ? 'Venda Delivery' : 'Venda PDV',
                        'reference' => $order->code,
                        'user_id' => $userId,
                    ]);
                }
            }

            if ($status === 'completed') {
                $this->recordCustomerPurchase($order);
            }

            $registerCash = (bool) ($data['register_cash'] ?? true);
            if ($status === 'completed' && $registerCash) {
                $openRegister = CashRegister::where('status', 'open')->latest('opened_at')->first();
                if ($openRegister) {
                    CashMovement::create([
                        'cash_register_id' => $openRegister->id,
                        'order_id' => $order->id,
                        'user_id' => $userId,
                        'type' => 'sale',
                        'payment_method' => $paymentMethod,
                        'amount' => $total,
                        'description' => "Venda PDV {$order->code}",
                    ]);
                }
            }

            return $order->load(['items', 'customer']);
        });
    }

    public function queueDeliveryOrderForKitchen(Order $order): KitchenTicket
    {
        $existingTicket = $order->kitchenTickets()->latest('id')->first();
        if ($existingTicket) {
            return $existingTicket;
        }

        $sequence = ((int) KitchenTicket::query()
            ->where('store_id', $order->store_id)
            ->max('sequence')) + 1;

        $ticket = KitchenTicket::create([
            'store_id' => $order->store_id,
            'order_id' => $order->id,
            'sequence' => $sequence,
            'status' => KitchenTicket::STATUS_QUEUED,
            'priority' => 1,
            'notes' => $order->notes,
            'submitted_at' => now(),
        ]);

        $order->loadMissing('items.product.category');
        foreach ($order->items as $item) {
            KitchenTicketItem::create([
                'kitchen_ticket_id' => $ticket->id,
                'product_id' => $item->product_id,
                'product_name' => $item->product_name,
                'category_name' => $item->product?->category?->name,
                'quantity' => $item->quantity,
                'unit_price' => $item->unit_price,
                'total_price' => $item->total_price,
                'complements' => $item->complements,
            ]);
        }

        return $ticket->load('items');
    }

    /** @return array<int, string> */
    public function availableDeliveryTransitions(Order $order, bool $canSkipKitchen): array
    {
        return match ($order->status) {
            'pending' => ['preparing', 'cancelled'],
            'preparing' => [...($canSkipKitchen ? ['out_for_delivery'] : []), 'cancelled'],
            'ready_for_delivery' => ['out_for_delivery', 'cancelled'],
            'out_for_delivery' => ['delivered'],
            default => [],
        };
    }

    public function transitionDeliveryOrder(
        Order $order,
        string $status,
        ?string $cancellationReason,
        bool $canSkipKitchen,
    ): Order {
        return DB::transaction(function () use ($order, $status, $cancellationReason, $canSkipKitchen): Order {
            $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);
            if ($lockedOrder->channel !== 'delivery' || ! in_array($status, $this->availableDeliveryTransitions($lockedOrder, $canSkipKitchen), true)) {
                throw ValidationException::withMessages(['status' => 'Transição de status inválida para este pedido.']);
            }

            $notes = $lockedOrder->notes;
            if ($status === 'cancelled' && $cancellationReason !== null && $cancellationReason !== '') {
                $notes = trim(($notes ? $notes."\n" : '').'Motivo do cancelamento: '.$cancellationReason);
            }

            $lockedOrder->update(['status' => $status, 'notes' => $notes]);

            if ($status === 'preparing') {
                $this->queueDeliveryOrderForKitchen($lockedOrder);
            }

            if ($status === 'out_for_delivery') {
                $ticket = $lockedOrder->kitchenTickets()->latest('id')->first();
                if ($ticket && in_array($ticket->status, [KitchenTicket::STATUS_QUEUED, KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_READY], true)) {
                    $ticket->update([
                        'status' => KitchenTicket::STATUS_SERVED,
                        'served_at' => now(),
                    ]);
                    $ticket->items()->whereNull('served_at')->update(['served_at' => now()]);
                }
            }

            if ($status === 'delivered') {
                $this->recordCustomerPurchase($lockedOrder);
            }

            return $lockedOrder->fresh(['items', 'customer', 'kitchenTickets']);
        });
    }

    public function recordCustomerPurchase(Order $order): void
    {
        if (! $order->customer_id) {
            return;
        }

        $customer = Customer::lockForUpdate()->find($order->customer_id);
        if (! $customer) {
            return;
        }

        $completedOrders = $customer->orders()
            ->where(function ($query): void {
                $query->where('status', 'completed')
                    ->orWhere(function ($deliveryQuery): void {
                        $deliveryQuery->where('channel', 'delivery')->where('status', 'delivered');
                    });
            })
            ->get(['total', 'created_at']);
        $newOrdersCount = $completedOrders->count();
        $newTotalSpent = round((float) $completedOrders->sum('total'), 2);
        $loyaltyPoints = (int) $completedOrders->sum(fn ($completedOrder): int => (int) floor($completedOrder->total));
        $lastOrderAt = $completedOrders->max('created_at');
        $segment = $newOrdersCount === 0 ? 'novo' : ($newOrdersCount >= 2 ? 'recorrente' : $customer->segment);

        if ($newTotalSpent >= 500 || $newOrdersCount >= 8) {
            $segment = 'vip';
        }

        $customer->update([
            'orders_count' => $newOrdersCount,
            'total_spent' => $newTotalSpent,
            'loyalty_points' => $loyaltyPoints,
            'last_order_at' => $lastOrderAt,
            'segment' => $segment,
        ]);
    }

    public function cancelUnpaidOrderAndRestoreStock(Order $order): void
    {
        DB::transaction(function () use ($order): void {
            $lockedOrder = Order::withoutGlobalScopes()
                ->where('store_id', $order->store_id)
                ->lockForUpdate()
                ->findOrFail($order->id);

            if ($lockedOrder->status === 'cancelled') {
                return;
            }

            $sales = StockMovement::query()
                ->where('store_id', $lockedOrder->store_id)
                ->where('reference', $lockedOrder->code)
                ->where('type', 'sale')
                ->lockForUpdate()
                ->get();

            foreach ($sales as $sale) {
                $product = Product::withoutGlobalScope('store')
                    ->where('store_id', $lockedOrder->store_id)
                    ->lockForUpdate()
                    ->find($sale->product_id);

                if (! $product) {
                    continue;
                }

                $quantity = abs((int) $sale->quantity);
                $previousStock = (int) $product->stock_quantity;
                $newStock = $previousStock + $quantity;
                $product->update(['stock_quantity' => $newStock]);

                StockMovement::create([
                    'store_id' => $lockedOrder->store_id,
                    'product_id' => $product->id,
                    'type' => 'in',
                    'quantity' => $quantity,
                    'previous_stock' => $previousStock,
                    'new_stock' => $newStock,
                    'reason' => 'Estorno de pagamento online não aprovado',
                    'reference' => $lockedOrder->code,
                ]);
            }

            $lockedOrder->update(['status' => 'cancelled', 'amount_paid' => 0]);
        });
    }

    public function cancelPendingUnpaidOrder(Order $order): Order
    {
        return DB::transaction(function () use ($order): Order {
            $lockedOrder = Order::withoutGlobalScope('store')
                ->where('store_id', $order->store_id)
                ->lockForUpdate()
                ->findOrFail($order->id);

            if ($lockedOrder->status === 'cancelled') {
                return $lockedOrder->fresh(['items', 'customer', 'driver']);
            }

            if ($lockedOrder->status !== 'pending' || (float) $lockedOrder->amount_paid > 0) {
                throw ValidationException::withMessages([
                    'order' => 'Somente pedidos pendentes comprovadamente não pagos podem ser cancelados por aqui.',
                ]);
            }

            $transactions = PaymentTransaction::withoutGlobalScope('store')
                ->where('store_id', $lockedOrder->store_id)
                ->where('order_id', $lockedOrder->id)
                ->lockForUpdate()
                ->get();

            if ($transactions->contains(fn (PaymentTransaction $transaction): bool => ! in_array($transaction->status, ['CANCELLED', 'FAILED', 'EXPIRED'], true))) {
                throw ValidationException::withMessages([
                    'order' => 'Há uma tentativa de pagamento ainda ativa ou confirmada. Aguarde a conciliação antes de cancelar.',
                ]);
            }

            $sales = StockMovement::query()
                ->where('store_id', $lockedOrder->store_id)
                ->where('reference', $lockedOrder->code)
                ->where('type', 'sale')
                ->lockForUpdate()
                ->get();

            foreach ($sales as $sale) {
                $product = Product::withoutGlobalScope('store')
                    ->where('store_id', $lockedOrder->store_id)
                    ->lockForUpdate()
                    ->find($sale->product_id);

                if (! $product) {
                    continue;
                }

                $quantity = abs((int) $sale->quantity);
                $previousStock = (int) $product->stock_quantity;
                $newStock = $previousStock + $quantity;
                $product->update(['stock_quantity' => $newStock]);

                StockMovement::create([
                    'store_id' => $lockedOrder->store_id,
                    'product_id' => $product->id,
                    'type' => 'in',
                    'quantity' => $quantity,
                    'previous_stock' => $previousStock,
                    'new_stock' => $newStock,
                    'reason' => 'Cancelamento de pedido pendente não pago',
                    'reference' => $lockedOrder->code,
                ]);
            }

            $lockedOrder->update(['status' => 'cancelled', 'amount_paid' => 0]);

            return $lockedOrder->fresh(['items', 'customer', 'driver']);
        });
    }

    /**
     * @param  array<int, array<string, mixed>>  $selectedComplements
     * @return array{0: array<int, array{id: int, name: string, price: float, group_name: string}>, 1: float}
     */
    public function resolveComplements(Product $product, array $selectedComplements, string $errorKey): array
    {
        $selectedIds = [];
        foreach ($selectedComplements as $selectedComplement) {
            if (! is_array($selectedComplement) || ! isset($selectedComplement['id'])) {
                throw ValidationException::withMessages([
                    $errorKey => 'Selecione complementos válidos para este produto.',
                ]);
            }

            $selectedIds[] = (int) $selectedComplement['id'];
        }

        if (count($selectedIds) !== count(array_unique($selectedIds))) {
            throw ValidationException::withMessages([
                $errorKey => 'O mesmo complemento não pode ser selecionado mais de uma vez.',
            ]);
        }

        $selectedIds = array_values($selectedIds);
        $matchedIds = [];
        $resolvedComplements = [];
        $complementsTotal = 0.0;

        foreach ($product->complementGroups as $group) {
            $isRequired = $group->pivot->is_required ?? $group->is_required;
            $minChoices = (int) ($group->pivot->min_choices ?? $group->min_choices ?? 0);
            $minChoices = $isRequired ? max(1, $minChoices) : $minChoices;
            $maxChoices = max($minChoices, (int) ($group->pivot->max_choices ?? $group->max_choices));
            $chosenComplements = $group->complements
                ->whereIn('id', $selectedIds)
                ->values();
            $chosenCount = $chosenComplements->count();

            if ($chosenCount < $minChoices || $chosenCount > $maxChoices) {
                throw ValidationException::withMessages([
                    $errorKey => $chosenCount < $minChoices
                        ? "Selecione ao menos {$minChoices} opção(ões) em {$group->name}."
                        : "Selecione no máximo {$maxChoices} opção(ões) em {$group->name}.",
                ]);
            }

            foreach ($chosenComplements as $complement) {
                $matchedIds[] = $complement->id;
                $price = (float) $complement->price;
                $complementsTotal += $price;
                $resolvedComplements[] = [
                    'id' => $complement->id,
                    'name' => $complement->name,
                    'price' => $price,
                    'group_name' => $group->name,
                ];
            }
        }

        if (array_diff($selectedIds, $matchedIds) !== []) {
            throw ValidationException::withMessages([
                $errorKey => 'Um ou mais complementos não pertencem a este produto ou estão indisponíveis.',
            ]);
        }

        return [$resolvedComplements, $complementsTotal];
    }
}
