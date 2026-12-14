<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\ActivityLogger;
use App\Services\OrderService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SalesHistoryController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['pending', 'completed', 'preparing', 'ready_for_delivery', 'out_for_delivery', 'delivered', 'cancelled'])],
            'channel' => ['nullable', Rule::in(['pdv', 'delivery', 'salao'])],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $orders = Order::query()
            ->where('store_id', $request->user()->store_id)
            ->with(['customer:id,name,phone', 'user:id,name', 'driver:id,name,phone', 'items:id,order_id,product_name,complements,quantity,unit_price,total_price'])
            ->withCount(['paymentTransactions as active_payment_transactions_count' => fn ($transactions) => $transactions->whereNotIn('status', ['CANCELLED', 'FAILED', 'EXPIRED'])])
            ->when($filters['q'] ?? null, function ($query, string $search): void {
                $query->where(function ($nested) use ($search): void {
                    $nested->where('code', 'like', '%'.$search.'%')
                        ->orWhereHas('customer', fn ($customer) => $customer->where('name', 'like', '%'.$search.'%')->orWhere('phone', 'like', '%'.$search.'%'));
                });
            })
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->when($filters['channel'] ?? null, fn ($query, string $channel) => $query->where('channel', $channel))
            ->when($filters['from'] ?? null, fn ($query, string $date) => $query->whereDate('created_at', '>=', $date))
            ->when($filters['to'] ?? null, fn ($query, string $date) => $query->whereDate('created_at', '<=', $date))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString();

        $orders->getCollection()->each(function (Order $order): void {
            $order->setAttribute(
                'can_cancel',
                $order->status === 'pending'
                    && (float) $order->amount_paid <= 0
                    && (int) $order->active_payment_transactions_count === 0,
            );
            $order->makeHidden('active_payment_transactions_count');
        });

        return Inertia::render('Sales/Index', [
            'orders' => $orders,
            'filters' => $filters,
        ]);
    }

    public function cancel(Request $request, Order $order, OrderService $orders, ActivityLogger $audit): RedirectResponse
    {
        abort_unless((int) $order->store_id === (int) $request->user()->store_id, 404);
        $cancelledOrder = DB::transaction(function () use ($request, $order, $orders, $audit): Order {
            $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);
            $wasCancelled = $lockedOrder->status === 'cancelled';
            $before = ['status' => $lockedOrder->status, 'amount_paid' => (float) $lockedOrder->amount_paid];
            $cancelledOrder = $orders->cancelPendingUnpaidOrder($lockedOrder);

            if (! $wasCancelled) {
                $audit->record(
                    $request,
                    'order.cancelled',
                    $cancelledOrder,
                    "Cancelou o pedido {$cancelledOrder->code} (não pago)",
                    $before,
                    ['status' => $cancelledOrder->status, 'amount_paid' => (float) $cancelledOrder->amount_paid],
                );
            }

            return $cancelledOrder;
        });

        return back()->with('success', "Pedido {$cancelledOrder->code} cancelado. Nenhum reembolso foi processado.");
    }
}
