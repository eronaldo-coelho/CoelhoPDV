<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomerAddress;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DeliveryApiController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 100);
        $orders = Order::with(['customer:id,name,phone', 'items'])
            ->where('store_id', $request->user()->store_id)
            ->where('channel', 'delivery')
            ->when($request->query('status'), fn ($query, $status) => $query->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery', 'delivered', 'cancelled'])->where('status', $status))
            ->latest()
            ->paginate($perPage);

        return response()->json($orders);
    }

    public function store(Request $request, OrderService $orderService)
    {
        $store = $request->user()->store;
        if ($store?->enforce_opening_hours && ! $store->isOpenNow()) {
            return response()->json(['message' => 'A loja está fechada no momento.'], 422);
        }

        $validated = $request->validate([
            'customer_id' => ['nullable', 'required_with:customer_address_id', Rule::exists('customers', 'id')->where('store_id', $request->user()->store_id)],
            'customer_address_id' => ['nullable', 'integer', function ($attribute, $value, $fail) use ($request) {
                if ($value && ! CustomerAddress::where('customer_id', $request->input('customer_id'))->whereHas('customer', fn ($query) => $query->where('store_id', $request->user()->store_id))->whereKey($value)->exists()) {
                    $fail('O endereço não pertence ao cliente ou à sua loja.');
                }
            }],
            'payment_method' => ['required', Rule::in(['pix', 'credito', 'debito', 'dinheiro'])],
            'delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'delivery_address' => ['nullable', 'required_without:customer_address_id', 'string', 'max:255'],
            'delivery_neighborhood' => ['nullable', 'string', 'max:120'],
            'driver_name' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer'],
        ]);

        $order = $orderService->createOrder([...$validated, 'channel' => 'delivery', 'store_id' => $request->user()->store_id], $request->user()->id);

        return response()->json(['message' => 'Pedido de delivery criado com sucesso.', 'pedido' => $order], 201);
    }

    public function updateStatus(Request $request, Order $order, OrderService $orderService)
    {
        abort_unless((int) $order->store_id === (int) $request->user()->store_id && $order->channel === 'delivery', 404);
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

        return response()->json(['message' => 'Status atualizado.', 'pedido' => $order]);
    }
}
