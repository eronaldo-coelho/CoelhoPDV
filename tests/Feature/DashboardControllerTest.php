<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardControllerTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_dashboard_summarizes_valid_sales_without_including_other_stores_or_cancelled_orders(): void
    {
        $this->travelTo(Carbon::parse('2026-12-10 15:00:00'));

        $store = $this->createStore('11111111000111', 'Loja principal');
        $otherStore = $this->createStore('22222222000122', 'Outra loja');
        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'dashboard-user',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $todayPdvOrder = $this->createOrder($store, 'PDV-VALIDO', 'pdv', 'completed', 'pix', 90, now());
        $todayDeliveryOrder = $this->createOrder($store, 'DELIVERY-VALIDO', 'delivery', 'preparing', 'dinheiro', 30, now());
        $cancelledOrder = $this->createOrder($store, 'CANCELADO', 'pdv', 'cancelled', 'pix', 100, now());
        $weekOrder = $this->createOrder($store, 'SEMANA', 'pdv', 'completed', 'pix', 50, now()->subDays(2));
        $this->createOrder($store, 'PERIODO', 'pdv', 'completed', 'credito', 40, now()->subDays(7));
        $this->createOrder($otherStore, 'OUTRA-LOJA', 'delivery', 'completed', 'pix', 500, now());

        OrderItem::create([
            'order_id' => $todayPdvOrder->id,
            'product_name' => 'Lanche da casa',
            'quantity' => 2,
            'unit_price' => 35,
            'total_price' => 70,
        ]);
        OrderItem::create([
            'order_id' => $todayDeliveryOrder->id,
            'product_name' => 'Lanche da casa',
            'quantity' => 1,
            'unit_price' => 30,
            'total_price' => 30,
        ]);
        OrderItem::create([
            'order_id' => $cancelledOrder->id,
            'product_name' => 'Lanche da casa',
            'quantity' => 10,
            'unit_price' => 10,
            'total_price' => 100,
        ]);
        OrderItem::create([
            'order_id' => $weekOrder->id,
            'product_name' => 'Lanche da casa',
            'quantity' => 1,
            'unit_price' => 50,
            'total_price' => 50,
        ]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Index')
                ->where('kpis.todayRevenue', 120)
                ->where('kpis.todayCount', 2)
                ->where('kpis.averageTicket', 60)
                ->where('salesByDay.6.revenue', 120)
                ->where('weeklySummary.revenue', 170)
                ->where('weeklySummary.previousPeriodRevenue', 40)
                ->where('weeklySummary.changePercentage', 325)
                ->has('topProducts', 1)
                ->where('topProducts.0.product_name', 'Lanche da casa')
                ->where('topProducts.0.total_qty', 4)
                ->has('paymentBreakdown', 2)
                ->has('channelBreakdown', 2));
    }

    private function createStore(string $documentNumber, string $name): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => $documentNumber,
            'legal_name' => $name,
            'trade_name' => $name,
        ]);
    }

    private function createOrder(
        Store $store,
        string $code,
        string $channel,
        string $status,
        string $paymentMethod,
        float $total,
        Carbon $createdAt,
    ): Order {
        $order = Order::create([
            'store_id' => $store->id,
            'code' => $code,
            'channel' => $channel,
            'status' => $status,
            'payment_method' => $paymentMethod,
            'subtotal' => $total,
            'total' => $total,
        ]);

        DB::table('orders')->where('id', $order->id)->update([
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ]);

        return $order;
    }
}
