<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardApiController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $request->user()->store_id;
        $now = now();
        $todayStart = $now->copy()->startOfDay();
        $weekStart = $todayStart->copy()->subDays(6);

        $todayOrders = Order::where('store_id', $storeId)
            ->whereBetween('created_at', [$todayStart, $now])
            ->where('status', '!=', 'cancelled')
            ->get();
        $todayRevenue = round((float) $todayOrders->sum('total'), 2);
        $todayCount = $todayOrders->count();
        $lowStockQuery = Product::where('store_id', $storeId)->where('track_stock', true)->whereColumn('stock_quantity', '<=', 'min_stock');

        $salesByDate = Order::query()
            ->where('store_id', $storeId)
            ->whereBetween('created_at', [$weekStart, $now])
            ->where('status', '!=', 'cancelled')
            ->selectRaw('DATE(created_at) as sales_date, SUM(total) as revenue, COUNT(*) as orders_count')
            ->groupByRaw('DATE(created_at)')
            ->get()
            ->keyBy('sales_date');
        $salesByDay = collect(range(6, 0))->map(function (int $daysAgo) use ($todayStart, $salesByDate): array {
            $date = $todayStart->copy()->subDays($daysAgo);
            $sale = $salesByDate->get($date->toDateString());

            return [
                'date' => $date->toDateString(),
                'label' => $date->format('d/m'),
                'revenue' => round((float) ($sale?->revenue ?? 0), 2),
                'orders' => (int) ($sale?->orders_count ?? 0),
            ];
        })->values();
        $previousPeriodRevenue = round((float) Order::where('store_id', $storeId)
            ->where('created_at', '>=', $weekStart->copy()->subDays(7))
            ->where('created_at', '<', $weekStart)
            ->where('status', '!=', 'cancelled')
            ->sum('total'), 2);
        $weeklyRevenue = round((float) $salesByDay->sum('revenue'), 2);

        $topProducts = OrderItem::query()
            ->whereHas('order', fn ($query) => $query->where('store_id', $storeId)->whereBetween('created_at', [$weekStart, $now])->where('status', '!=', 'cancelled'))
            ->select('product_name', DB::raw('SUM(quantity) as total_qty'), DB::raw('SUM(total_price) as total_revenue'))
            ->groupBy('product_name')
            ->orderByDesc('total_qty')
            ->take(5)
            ->get();
        $paymentBreakdown = Order::where('store_id', $storeId)->whereBetween('created_at', [$todayStart, $now])->where('status', '!=', 'cancelled')
            ->selectRaw('payment_method as method, SUM(total) as total, COUNT(*) as count')->groupBy('payment_method')->get();
        $channelBreakdown = Order::where('store_id', $storeId)->whereBetween('created_at', [$todayStart, $now])->where('status', '!=', 'cancelled')
            ->selectRaw('channel, SUM(total) as revenue, COUNT(*) as count')->groupBy('channel')->get();

        return response()->json([
            'loja' => $request->user()->store,
            'permissoes' => $request->user()->getEffectivePermissions(),
            'resumo' => [
                'vendas_hoje' => $todayRevenue,
                'pedidos_hoje' => $todayCount,
                'ticket_medio_hoje' => $todayCount > 0 ? round($todayRevenue / $todayCount, 2) : 0,
                'vendas_pdv_hoje' => round((float) $todayOrders->where('channel', 'pdv')->sum('total'), 2),
                'vendas_delivery_hoje' => round((float) $todayOrders->where('channel', 'delivery')->sum('total'), 2),
                'produtos_estoque_baixo' => (clone $lowStockQuery)->count(),
                'clientes_total' => Customer::where('store_id', $storeId)->count(),
                'clientes_vip' => Customer::where('store_id', $storeId)->where('segment', 'vip')->count(),
                'delivery_pendentes' => Order::where('store_id', $storeId)->where('channel', 'delivery')->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery'])->count(),
                'caixa_aberto' => CashRegister::where('store_id', $storeId)->where('status', 'open')->exists(),
                'variação_semanal_percentual' => $previousPeriodRevenue > 0 ? round((($weeklyRevenue - $previousPeriodRevenue) / $previousPeriodRevenue) * 100, 1) : null,
            ],
            'estoque_baixo' => (clone $lowStockQuery)->with('category:id,name')->orderBy('stock_quantity')->take(6)->get(),
            'vendas_ultimos_7_dias' => $salesByDay,
            'produtos_mais_vendidos' => $topProducts,
            'pagamentos_hoje' => $paymentBreakdown,
            'canais_hoje' => $channelBreakdown,
            'delivery_ativos' => Order::with('customer:id,name,phone')->where('store_id', $storeId)->where('channel', 'delivery')->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery'])->latest()->take(5)->get(),
        ]);
    }
}
