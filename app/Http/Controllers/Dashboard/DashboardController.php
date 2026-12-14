<?php

namespace App\Http\Controllers\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        $now = now();
        $todayStart = $now->copy()->startOfDay();
        $weekStart = $todayStart->copy()->subDays(6);

        $todayOrders = Order::whereBetween('created_at', [$todayStart, $now])
            ->where('status', '!=', 'cancelled')
            ->get();

        $todayRevenue = round((float) $todayOrders->sum('total'), 2);
        $todayCount = $todayOrders->count();
        $averageTicket = $todayCount > 0 ? round($todayRevenue / $todayCount, 2) : 0;

        $pdvRevenue = round((float) $todayOrders->where('channel', 'pdv')->sum('total'), 2);
        $deliveryRevenue = round((float) $todayOrders->where('channel', 'delivery')->sum('total'), 2);

        $activeDeliveries = Order::with('customer')
            ->where('channel', 'delivery')
            ->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery'])
            ->latest()
            ->take(5)
            ->get();

        $lowStockProducts = Product::with('category')
            ->where('track_stock', true)
            ->whereColumn('stock_quantity', '<=', 'min_stock')
            ->orderBy('stock_quantity')
            ->take(6)
            ->get();

        $recentOrders = Order::with(['customer', 'items'])
            ->latest()
            ->take(8)
            ->get();

        $salesByDate = Order::query()
            ->whereBetween('created_at', [$weekStart, $now])
            ->where('status', '!=', 'cancelled')
            ->selectRaw('DATE(created_at) as sales_date, SUM(total) as revenue, COUNT(*) as orders_count')
            ->groupByRaw('DATE(created_at)')
            ->get()
            ->keyBy('sales_date');

        $salesByDay = collect(range(6, 0))
            ->map(function (int $daysAgo) use ($todayStart, $salesByDate): array {
                $date = $todayStart->copy()->subDays($daysAgo);
                $daySales = $salesByDate->get($date->toDateString());

                return [
                    'date' => $date->toDateString(),
                    'label' => $date->format('d/m'),
                    'revenue' => round((float) ($daySales?->revenue ?? 0), 2),
                    'orders' => (int) ($daySales?->orders_count ?? 0),
                ];
            })
            ->values();

        $weeklyRevenue = round((float) $salesByDay->sum('revenue'), 2);
        $previousPeriodRevenue = round((float) Order::query()
            ->where('created_at', '>=', $weekStart->copy()->subDays(7))
            ->where('created_at', '<', $weekStart)
            ->where('status', '!=', 'cancelled')
            ->sum('total'), 2);

        $weeklyChangePercentage = $previousPeriodRevenue > 0
            ? round((($weeklyRevenue - $previousPeriodRevenue) / $previousPeriodRevenue) * 100, 1)
            : null;

        $topProducts = OrderItem::query()
            ->whereHas('order', fn ($query) => $query
                ->whereBetween('created_at', [$weekStart, $now])
                ->where('status', '!=', 'cancelled'))
            ->select(
                'product_name',
                DB::raw('SUM(quantity) as total_qty'),
                DB::raw('SUM(total_price) as total_revenue')
            )
            ->groupBy('product_name')
            ->orderByDesc('total_qty')
            ->take(5)
            ->get();

        $paymentBreakdown = Order::query()
            ->whereBetween('created_at', [$todayStart, $now])
            ->where('status', '!=', 'cancelled')
            ->selectRaw('payment_method as method, SUM(total) as total, COUNT(*) as count')
            ->groupBy('payment_method')
            ->orderByDesc('total')
            ->get();

        $channelBreakdown = Order::query()
            ->whereBetween('created_at', [$todayStart, $now])
            ->where('status', '!=', 'cancelled')
            ->selectRaw('channel, SUM(total) as revenue, COUNT(*) as count')
            ->groupBy('channel')
            ->get();

        return Inertia::render('Dashboard/Index', [
            'kpis' => [
                'todayRevenue' => $todayRevenue,
                'todayCount' => $todayCount,
                'averageTicket' => $averageTicket,
                'pdvRevenue' => $pdvRevenue,
                'deliveryRevenue' => $deliveryRevenue,
                'customersCount' => Customer::count(),
                'vipCount' => Customer::where('segment', 'vip')->count(),
                'lowStockCount' => Product::where('track_stock', true)->whereColumn('stock_quantity', '<=', 'min_stock')->count(),
                'activeDeliveryCount' => Order::where('channel', 'delivery')->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery'])->count(),
            ],
            'activeDeliveries' => $activeDeliveries,
            'lowStockProducts' => $lowStockProducts,
            'recentOrders' => $recentOrders,
            'topProducts' => $topProducts,
            'paymentBreakdown' => $paymentBreakdown,
            'salesByDay' => $salesByDay,
            'weeklySummary' => [
                'revenue' => $weeklyRevenue,
                'previousPeriodRevenue' => $previousPeriodRevenue,
                'changePercentage' => $weeklyChangePercentage,
            ],
            'channelBreakdown' => $channelBreakdown,
        ]);
    }
}
