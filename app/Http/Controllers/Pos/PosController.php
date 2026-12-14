<?php

namespace App\Http\Controllers\Pos;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\StorePaymentConfig;
use App\Services\OrderService;
use App\Services\Payments\MercadoPagoPointService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PosController extends Controller
{
    public function index(MercadoPagoPointService $pointService): Response
    {
        $store = request()->user()?->store;

        return Inertia::render('Pos/Index', [
            'categories' => Category::orderBy('sort_order')->get(),
            'products' => Product::with([
                'category',
                'images',
                'complementGroups' => fn ($query) => $query
                    ->where('complement_groups.is_active', true)
                    ->with(['complements' => fn ($complements) => $complements->where('is_active', true)]),
            ])
                ->where('is_active', true)
                ->whereIn('channel', ['both', 'pos_only'])
                ->orderedByCategory()
                ->get(),
            'customers' => Customer::where('is_active', true)->orderBy('name')->get(['id', 'name', 'phone', 'address', 'neighborhood', 'segment', 'loyalty_points']),
            'recentOrders' => Order::with(['customer', 'items'])
                ->latest()
                ->take(10)
                ->get(),
            'cashRegisterOpen' => CashRegister::ensureOpenForStore($store, request()->user()?->id) !== null,
            'pixAutomaticEnabled' => StorePaymentConfig::where('store_id', request()->user()?->store_id)
                ->where('provider', 'mercadopago')
                ->where('is_active', true)
                ->exists(),
            'pointPaymentEnabled' => $store ? $pointService->assignedTerminal($store, 'pdv') !== null : false,
            'availableCoupons' => Coupon::availableForChannel('pdv'),
            'storeHours' => [
                'is_open_now' => $store?->isOpenNow() ?? true,
                'enforce_opening_hours' => (bool) ($store?->enforce_opening_hours ?? false),
                'opening_hours' => $store?->opening_hours,
            ],
        ]);
    }

    public function store(Request $request, OrderService $orderService): RedirectResponse
    {
        $store = $request->user()?->store;

        // Bloqueia venda fora do horário de funcionamento quando a restrição está ativa
        if ($store && $store->enforce_opening_hours && ! $store->isOpenNow()) {
            return back()->with('error', 'A loja está fechada fora do horário de funcionamento. Não é possível registrar vendas no momento.');
        }

        if (! CashRegister::ensureOpenForStore($store, $request->user()?->id)) {
            return back()->with('error', 'O caixa está fechado. Abra o caixa antes de realizar vendas.');
        }

        $validated = $request->validate([
            'channel' => ['required', 'in:pdv,delivery'],
            'customer_id' => ['nullable', Rule::exists('customers', 'id')->where('store_id', $request->user()?->store_id)],
            'payment_method' => ['required', 'in:pix,credito,debito,dinheiro'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'amount_paid' => ['nullable', 'numeric', 'min:0'],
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

        $order = $orderService->createOrder($validated, $request->user()?->id);
        $order->load(['items', 'customer', 'store']);

        return back()
            ->with('lastOrder', $order);
    }
}
