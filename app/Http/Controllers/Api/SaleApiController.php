<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SaleApiController extends Controller
{
    public function index(Request $request)
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 100);
        $orders = Order::with(['customer:id,name,phone', 'items'])
            ->where('store_id', $request->user()->store_id)
            ->when($request->query('channel'), fn ($query, $channel) => $query->where('channel', $channel))
            ->when($request->query('status'), fn ($query, $status) => $query->where('status', $status))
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
        if (! CashRegister::where('store_id', $request->user()->store_id)->where('status', 'open')->exists()) {
            return response()->json(['message' => 'O caixa está fechado. Abra o caixa antes de realizar vendas.'], 422);
        }

        $validated = $request->validate([
            'channel' => ['required', Rule::in(['pdv', 'delivery'])],
            'customer_id' => ['nullable', Rule::exists('customers', 'id')->where('store_id', $request->user()->store_id)],
            'payment_method' => ['required', Rule::in(['pix', 'credito', 'debito', 'dinheiro'])],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
            'delivery_address' => ['nullable', 'string', 'max:255'],
            'delivery_neighborhood' => ['nullable', 'string', 'max:120'],
            'driver_name' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer'],
        ]);

        $validated['store_id'] = $request->user()->store_id;
        $order = $orderService->createOrder($validated, $request->user()->id);

        return response()->json(['message' => 'Venda criada com sucesso.', 'venda' => $order->load(['items', 'customer'])], 201);
    }
}
