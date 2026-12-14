<?php

namespace App\Http\Controllers\Reports;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Services\CatalogCsvService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function index(Request $request, string $type): Response
    {
        abort_unless(in_array($type, ['pdv', 'caixa', 'salao', 'delivery', 'estoque', 'crm', 'cupons'], true), 404);

        $request->validate([
            'period' => ['nullable', 'integer', Rule::in([7, 30, 90, 365])],
            'start' => ['nullable', 'date'],
            'end' => ['nullable', 'date'],
        ]);

        [$start, $end] = $this->resolvePeriod($request);

        $moduleMeta = match ($type) {
            'pdv' => ['title' => 'Relatório do PDV', 'subtitle' => 'Vendas realizadas no balcão e no ponto de venda'],
            'caixa' => ['title' => 'Relatório do Caixa', 'subtitle' => 'Movimentação, vendas e formas de pagamento do caixa'],
            'salao' => ['title' => 'Relatório do Salão', 'subtitle' => 'Comandas e vendas vinculadas às mesas'],
            'delivery' => ['title' => 'Relatório do Delivery', 'subtitle' => 'Vendas, canais e produtos do delivery'],
            'estoque' => ['title' => 'Relatório de Estoque', 'subtitle' => 'Produtos vendidos e indicadores de movimentação'],
            'crm' => ['title' => 'Relatório de Clientes', 'subtitle' => 'Recorrência, ticket e clientes identificados'],
            'cupons' => ['title' => 'Relatório de Cupons', 'subtitle' => 'Pedidos e vendas realizados com descontos'],
        };

        $orders = $this->scopeOrders(Order::query(), $type)
            ->whereBetween('created_at', [$start, $end])
            ->where('status', '!=', 'cancelled')
            ->with('customer:id,name,first_name,last_name');

        $summaryOrders = (clone $orders)->get();
        $revenue = round((float) $summaryOrders->sum('total'), 2);
        $orderCount = $summaryOrders->count();
        $itemsSold = (int) OrderItem::query()
            ->whereHas('order', fn ($query) => $this->scopeOrders($query, $type)
                ->whereBetween('created_at', [$start, $end])
                ->where('status', '!=', 'cancelled'))
            ->sum('quantity');

        $salesByDate = $this->scopeOrders(Order::query(), $type)
            ->whereBetween('created_at', [$start, $end])
            ->where('status', '!=', 'cancelled')
            ->selectRaw('DATE(created_at) as sales_date, SUM(total) as revenue, COUNT(*) as orders_count')
            ->groupByRaw('DATE(created_at)')
            ->get()
            ->keyBy('sales_date');

        $days = min($start->diffInDays($end) + 1, 366);
        $salesByDay = collect(range(0, $days - 1))
            ->map(function (int $offset) use ($start, $salesByDate): array {
                $date = $start->copy()->addDays($offset);
                $sale = $salesByDate->get($date->toDateString());

                return [
                    'date' => $date->toDateString(),
                    'label' => $date->format('d/m'),
                    'revenue' => round((float) ($sale?->revenue ?? 0), 2),
                    'orders' => (int) ($sale?->orders_count ?? 0),
                ];
            })
            ->values();

        $channelBreakdown = (clone $orders)
            ->selectRaw('channel, SUM(total) as revenue, COUNT(*) as orders_count')
            ->groupBy('channel')
            ->get()
            ->map(fn ($row) => [
                'channel' => $row->channel,
                'revenue' => round((float) $row->revenue, 2),
                'count' => (int) $row->orders_count,
            ]);

        $paymentBreakdown = (clone $orders)
            ->selectRaw('payment_method as method, SUM(total) as revenue, COUNT(*) as orders_count')
            ->groupBy('payment_method')
            ->orderByDesc('revenue')
            ->get()
            ->map(fn ($row) => [
                'method' => $row->method,
                'revenue' => round((float) $row->revenue, 2),
                'count' => (int) $row->orders_count,
            ]);

        $topProducts = OrderItem::query()
            ->whereHas('order', fn ($query) => $this->scopeOrders($query, $type)
                ->whereBetween('created_at', [$start, $end])
                ->where('status', '!=', 'cancelled'))
            ->select('product_name', DB::raw('SUM(quantity) as quantity'), DB::raw('SUM(total_price) as revenue'))
            ->groupBy('product_name')
            ->orderByDesc('revenue')
            ->limit(8)
            ->get()
            ->map(fn ($row) => [
                'name' => $row->product_name,
                'quantity' => (int) $row->quantity,
                'revenue' => round((float) $row->revenue, 2),
            ]);

        $topCustomers = (clone $orders)
            ->whereNotNull('customer_id')
            ->selectRaw('customer_id, SUM(total) as revenue, COUNT(*) as orders_count')
            ->groupBy('customer_id')
            ->orderByDesc('revenue')
            ->limit(8)
            ->get()
            ->map(function ($row): array {
                $customer = Customer::find($row->customer_id);

                return [
                    'name' => $customer ? trim(($customer->first_name ?: '').' '.($customer->last_name ?: '').' '.$customer->name) : 'Cliente',
                    'revenue' => round((float) $row->revenue, 2),
                    'count' => (int) $row->orders_count,
                ];
            });

        $recentOrders = (clone $orders)
            ->with(['customer:id,name,first_name,last_name'])
            ->latest()
            ->limit(12)
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'code' => $order->code,
                'channel' => $order->channel,
                'status' => $order->status,
                'payment_method' => $order->payment_method,
                'total' => round((float) $order->total, 2),
                'created_at' => $order->created_at?->toISOString(),
                'customer_name' => $order->customer
                    ? trim(($order->customer->first_name ?: '').' '.($order->customer->last_name ?: '').' '.$order->customer->name)
                    : 'Cliente avulso',
            ]);

        return Inertia::render('Reports/Index', [
            'module' => [
                'type' => $type,
                'title' => $moduleMeta['title'],
                'subtitle' => $moduleMeta['subtitle'],
            ],
            'filters' => [
                'period' => (int) ($request->integer('period') ?: 30),
                'start' => $start->toDateString(),
                'end' => $end->toDateString(),
            ],
            'summary' => [
                'revenue' => $revenue,
                'orders' => $orderCount,
                'averageTicket' => $orderCount > 0 ? round($revenue / $orderCount, 2) : 0,
                'itemsSold' => $itemsSold,
            ],
            'salesByDay' => $salesByDay,
            'channelBreakdown' => $channelBreakdown,
            'paymentBreakdown' => $paymentBreakdown,
            'topProducts' => $topProducts,
            'topCustomers' => $topCustomers,
            'recentOrders' => $recentOrders,
            'moduleMeta' => $moduleMeta,
        ]);
    }

    public function export(Request $request, CatalogCsvService $csv, string $type): StreamedResponse
    {
        abort_unless(in_array($type, ['pdv', 'caixa', 'salao', 'delivery', 'estoque', 'crm', 'cupons'], true), 404);

        $request->validate([
            'format' => ['required', Rule::in(['sales', 'products', 'customers'])],
            'period' => ['nullable', 'integer', Rule::in([7, 30, 90, 365])],
            'start' => ['nullable', 'date'],
            'end' => ['nullable', 'date'],
        ]);

        [$start, $end] = $this->resolvePeriod($request);
        $format = $request->string('format')->toString();

        return match ($format) {
            'products' => $this->exportProducts($csv, $start, $end, $type),
            'customers' => $this->exportCustomers($csv, $start, $end, $type),
            default => $this->exportSales($csv, $start, $end, $type),
        };
    }

    private function resolvePeriod(Request $request): array
    {
        if ($request->filled('start') && $request->filled('end')) {
            $start = Carbon::parse($request->string('start')->toString())->startOfDay();
            $end = Carbon::parse($request->string('end')->toString())->endOfDay();

            if ($end->lt($start)) {
                [$start, $end] = [$end->copy()->startOfDay(), $start->copy()->endOfDay()];
            }

            return [$start, $end];
        }

        $period = $request->integer('period', 30);
        $end = now()->endOfDay();
        $start = now()->subDays(max($period - 1, 0))->startOfDay();

        return [$start, $end];
    }

    private function exportSales(CatalogCsvService $csv, Carbon $start, Carbon $end, string $type): StreamedResponse
    {
        $headers = ['Código', 'Data', 'Status', 'Canal', 'Pagamento', 'Cliente', 'Subtotal', 'Desconto', 'Frete', 'Total'];
        $orders = $this->scopeOrders(Order::query(), $type)
            ->with('customer:id,name,first_name,last_name')
            ->whereBetween('created_at', [$start, $end])
            ->where('status', '!=', 'cancelled')
            ->latest()
            ->lazy();

        $rows = $orders->map(fn (Order $order): array => [
            $order->code,
            $order->created_at?->format('d/m/Y H:i'),
            $order->status,
            $order->channel,
            $order->payment_method,
            $order->customer
                ? trim(($order->customer->first_name ?: '').' '.($order->customer->last_name ?: '').' '.$order->customer->name)
                : 'Cliente avulso',
            number_format((float) $order->subtotal, 2, ',', '.'),
            number_format((float) $order->discount, 2, ',', '.'),
            number_format((float) $order->delivery_fee, 2, ',', '.'),
            number_format((float) $order->total, 2, ',', '.'),
        ]);

        return $csv->download('relatorio-'.$type.'-vendas-'.$start->format('Y-m-d').'-'.$end->format('Y-m-d').'.csv', $headers, $rows);
    }

    private function exportProducts(CatalogCsvService $csv, Carbon $start, Carbon $end, string $type): StreamedResponse
    {
        $headers = ['Produto', 'Quantidade vendida', 'Faturamento'];
        $rows = OrderItem::query()
            ->whereHas('order', fn ($query) => $this->scopeOrders($query, $type)
                ->whereBetween('created_at', [$start, $end])
                ->where('status', '!=', 'cancelled'))
            ->select('product_name', DB::raw('SUM(quantity) as quantity'), DB::raw('SUM(total_price) as revenue'))
            ->groupBy('product_name')
            ->orderByDesc('revenue')
            ->lazy()
            ->map(fn ($row): array => [
                $row->product_name,
                (int) $row->quantity,
                number_format((float) $row->revenue, 2, ',', '.'),
            ]);

        return $csv->download('relatorio-'.$type.'-produtos-'.$start->format('Y-m-d').'-'.$end->format('Y-m-d').'.csv', $headers, $rows);
    }

    private function exportCustomers(CatalogCsvService $csv, Carbon $start, Carbon $end, string $type): StreamedResponse
    {
        $headers = ['Cliente', 'Telefone', 'Pedidos no período', 'Faturamento no período'];
        $rows = $this->scopeOrders(Order::query(), $type)
            ->with('customer:id,name,first_name,last_name,phone')
            ->whereBetween('created_at', [$start, $end])
            ->where('status', '!=', 'cancelled')
            ->whereNotNull('customer_id')
            ->selectRaw('customer_id, COUNT(*) as orders_count, SUM(total) as revenue')
            ->groupBy('customer_id')
            ->orderByDesc('revenue')
            ->lazy()
            ->map(function ($row): array {
                $customer = Customer::find($row->customer_id);

                return [
                    $customer ? trim(($customer->first_name ?: '').' '.($customer->last_name ?: '').' '.$customer->name) : 'Cliente',
                    $customer?->phone,
                    (int) $row->orders_count,
                    number_format((float) $row->revenue, 2, ',', '.'),
                ];
            });

        return $csv->download('relatorio-'.$type.'-clientes-'.$start->format('Y-m-d').'-'.$end->format('Y-m-d').'.csv', $headers, $rows);
    }

    private function scopeOrders(Builder $query, string $type): Builder
    {
        return match ($type) {
            'pdv' => $query->where('channel', 'pdv'),
            'delivery' => $query->where('channel', 'delivery'),
            'salao' => $query->whereNotNull('table_session_id'),
            'crm' => $query->whereNotNull('customer_id'),
            'cupons' => $query->whereNotNull('coupon_id'),
            default => $query,
        };
    }
}
