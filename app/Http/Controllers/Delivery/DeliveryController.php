<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\DeliveryDriver;
use App\Models\Order;
use App\Models\Product;
use App\Services\OrderService;
use App\Services\Payments\MercadoPagoPointService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryController extends Controller
{
    public function index(): Response
    {
        $orders = Order::with(['customer', 'items', 'driver'])
            ->where('channel', 'delivery')
            ->where(function ($query): void {
                $query->whereDoesntHave('paymentTransactions')
                    ->orWhereHas('paymentTransactions', fn ($transactions) => $transactions->where('status', 'PAID'));
            })
            ->latest()
            ->take(50)
            ->get();

        return Inertia::render('Delivery/Index', [
            'orders' => $orders,
        ]);
    }

    public function courier(Request $request): Response
    {
        $orders = Order::query()
            ->where('store_id', $request->user()->store_id)
            ->where('channel', 'delivery')
            ->where(function ($query): void {
                $query->whereIn('status', ['ready_for_delivery', 'out_for_delivery'])
                    ->orWhere(function ($delivered): void {
                        $delivered->where('status', 'delivered')->whereDate('updated_at', today());
                    });
            })
            ->with([
                'customer:id,name,phone',
                'items:id,order_id,product_name,quantity',
                'driver:id,name,phone',
            ])
            ->latest('id')
            ->take(100)
            ->get([
                'id', 'store_id', 'code', 'customer_id', 'driver_id', 'channel', 'status',
                'delivery_address', 'delivery_neighborhood', 'driver_name', 'notes', 'created_at', 'updated_at',
            ]);

        return Inertia::render('Delivery/Courier', [
            'orders' => $orders,
        ]);
    }

    public function create(Request $request, MercadoPagoPointService $pointService): Response
    {
        $store = $request->user()?->store;

        return Inertia::render('Delivery/Create', [
            'pointPaymentEnabled' => $store ? $pointService->assignedTerminal($store, 'delivery') !== null : false,
            'customers' => Customer::where('is_active', true)
                ->with(['addresses' => fn ($query) => $query->orderByDesc('is_primary')->orderBy('id')])
                ->orderBy('name')
                ->get(['id', 'name', 'phone', 'address', 'neighborhood']),
            'products' => Product::with([
                'complementGroups' => fn ($query) => $query
                    ->where('complement_groups.is_active', true)
                    ->with(['complements' => fn ($complements) => $complements->where('is_active', true)]),
            ])
                ->where('is_active', true)
                ->whereIn('channel', ['both', 'delivery_only'])
                ->orderedByCategory()
                ->get(['id', 'name', 'price', 'stock_quantity', 'track_stock', 'badge_color', 'image_path']),
            'deliveryConfig' => [
                'latitude' => $store?->delivery_latitude,
                'longitude' => $store?->delivery_longitude,
                'max_radius_km' => $store?->delivery_max_radius_km ?? 10,
                'price_per_km' => $store?->delivery_price_per_km ?? 2,
                'neighborhood_fees' => $store?->delivery_neighborhood_fees ?? [],
            ],
            'storeHours' => [
                'is_open_now' => $store?->isOpenNow() ?? true,
                'enforce_opening_hours' => (bool) ($store?->enforce_opening_hours ?? false),
                'opening_hours' => $store?->opening_hours,
            ],
            'availableCoupons' => Coupon::availableForChannel('delivery'),
        ]);
    }

    public function area(Request $request): Response
    {
        $store = $request->user()?->store;

        return Inertia::render('Delivery/Area', [
            'storeAddress' => $store?->address ?? '',
            'deliveryConfig' => [
                'latitude' => $store?->delivery_latitude,
                'longitude' => $store?->delivery_longitude,
                'max_radius_km' => $store?->delivery_max_radius_km ?? 10,
                'price_per_km' => $store?->delivery_price_per_km ?? 2,
                'neighborhood_fees' => $store?->delivery_neighborhood_fees ?? [],
            ],
        ]);
    }

    public function saveArea(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'delivery_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'delivery_longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'delivery_max_radius_km' => ['required', 'numeric', 'min:0.5', 'max:200'],
            'delivery_price_per_km' => ['required', 'numeric', 'min:0'],
            'delivery_neighborhood_fees' => ['nullable', 'array'],
            'delivery_neighborhood_fees.*.neighborhood' => ['required', 'string', 'max:120'],
            'delivery_neighborhood_fees.*.fee' => ['required', 'numeric', 'min:0'],
        ]);

        $request->user()?->store?->update([
            'delivery_latitude' => $validated['delivery_latitude'] ?? null,
            'delivery_longitude' => $validated['delivery_longitude'] ?? null,
            'delivery_max_radius_km' => $validated['delivery_max_radius_km'],
            'delivery_price_per_km' => $validated['delivery_price_per_km'],
            'delivery_neighborhood_fees' => $validated['delivery_neighborhood_fees'] ?? [],
        ]);

        return back()->with('success', 'Área de entrega e taxas atualizadas com sucesso!');
    }

    public function store(Request $request, OrderService $orderService): RedirectResponse
    {
        $store = $request->user()?->store;

        // Bloqueia delivery fora do horário de funcionamento quando a restrição está ativa
        if ($store && $store->enforce_opening_hours && ! $store->isOpenNow()) {
            return back()->with('error', 'A loja está fechada fora do horário de funcionamento. Não é possível criar pedidos de delivery no momento.');
        }

        $validated = $request->validate([
            'customer_id' => ['nullable', 'required_with:customer_address_id', Rule::exists('customers', 'id')->where('store_id', $request->user()?->store_id)],
            'customer_address_id' => ['nullable', 'integer'],
            'payment_method' => ['required', 'in:pix,credito,debito,dinheiro'],
            'delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'delivery_address' => ['nullable', 'required_without:customer_address_id', 'string', 'max:255'],
            'delivery_neighborhood' => ['nullable', 'string', 'max:120'],
            'driver_name' => ['nullable', 'string', 'max:100'],
            'driver_id' => ['nullable', 'integer', Rule::exists('delivery_drivers', 'id')->where('store_id', $request->user()?->store_id)->where('is_active', true)],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer', 'exists:complements,id'],
        ]);

        if (! empty($validated['driver_id'])) {
            $validated['driver_name'] = DeliveryDriver::where('store_id', $request->user()->store_id)
                ->where('is_active', true)->findOrFail($validated['driver_id'])->name;
        }

        $order = $orderService->createOrder([...$validated, 'channel' => 'delivery'], $request->user()?->id);

        return redirect()
            ->route('delivery.index')
            ->with('lastOrder', $order);
    }

    public function updateStatus(Request $request, Order $order, OrderService $orderService, WhatsAppService $whatsApp): RedirectResponse
    {
        $user = $request->user()->loadMissing('roleRelation');
        $isAdmin = $user->role === 'admin' || (bool) $user->roleRelation?->is_admin;
        $canDispatch = $isAdmin || $user->hasPermission('delivery.drivers');
        $requestedStatus = $request->input('status');

        if (in_array($requestedStatus, ['out_for_delivery', 'delivered'], true)) {
            abort_unless($canDispatch, 403);
        } else {
            abort_unless($isAdmin || $user->hasPermission('delivery'), 403);
        }

        $canSkipKitchen = $isAdmin || ($user->hasPermission('cozinha') && $user->hasPermission('delivery'));
        abort_unless((int) $order->store_id === (int) $user->store_id && $order->channel === 'delivery', 404);
        $validated = $request->validate([
            'status' => ['required', Rule::in($orderService->availableDeliveryTransitions($order, $canSkipKitchen))],
            'cancellation_reason' => ['nullable', 'string', 'max:500'],
        ]);

        $order = $orderService->transitionDeliveryOrder(
            $order,
            $validated['status'],
            $validated['cancellation_reason'] ?? null,
            $canSkipKitchen,
        );

        $whatsApp->sendOrderStatusNotification($order, $validated['status']);

        return back()->with('success', "Status do pedido {$order->code} atualizado!");
    }

    public function pendingCheck(Request $request): JsonResponse
    {
        $storeId = $request->user()?->store_id;
        if (! $storeId) {
            return response()->json(['order' => null]);
        }

        // Apenas pedidos "prontos para aprovação": dinheiro na entrega (pagamento na hora)
        // ou pedidos cujo pagamento (Pix/credito/debito) já foi confirmado.
        $order = Order::query()
            ->where('store_id', $storeId)
            ->where('channel', 'delivery')
            ->where('status', 'pending')
            ->where(function ($query) {
                $query->where(function ($manualPayments) {
                    $manualPayments->whereIn('payment_method', ['dinheiro', 'debito', 'credito'])
                        ->whereDoesntHave('paymentTransactions');
                })
                    ->orWhereExists(function ($sub) {
                        $sub->selectRaw('1')
                            ->from('payment_transactions')
                            ->whereColumn('payment_transactions.order_id', 'orders.id')
                            ->where('payment_transactions.status', 'PAID');
                    });
            })
            ->with([
                'customer:id,name,phone',
                'items:id,order_id,product_name,complements,quantity,unit_price,total_price',
            ])
            ->latest('id')
            ->first([
                'id',
                'code',
                'customer_id',
                'status',
                'payment_method',
                'subtotal',
                'discount',
                'delivery_fee',
                'total',
                'delivery_address',
                'delivery_neighborhood',
                'notes',
                'driver_id',
                'driver_name',
                'created_at',
            ]);

        return response()->json(['order' => $order]);
    }
}
