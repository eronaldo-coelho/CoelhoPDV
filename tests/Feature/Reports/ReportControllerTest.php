<?php

namespace Tests\Feature\Reports;

use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportControllerTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_reports_render_store_totals_and_export_sales_for_the_selected_period(): void
    {
        $this->travelTo(Carbon::parse('2026-12-10 15:00:00'));

        $store = $this->createStore('11111111000111', 'Loja principal');
        $otherStore = $this->createStore('22222222000122', 'Outra loja');
        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'reports-user',
            'role' => 'admin',
            'is_active' => true,
        ]);

        $validOrder = $this->createOrder($store, 'VEND-001', 'pdv', 'completed', 'pix', 90);
        $deliveryOrder = $this->createOrder($store, 'VEND-002', 'delivery', 'delivered', 'credito', 110);
        $cancelledOrder = $this->createOrder($store, 'VEND-X', 'pdv', 'cancelled', 'pix', 500);
        $this->createOrder($otherStore, 'OUTRA-001', 'pdv', 'completed', 'pix', 800);

        OrderItem::create([
            'order_id' => $validOrder->id,
            'product_name' => 'Pizza Grande',
            'quantity' => 2,
            'unit_price' => 45,
            'total_price' => 90,
        ]);
        OrderItem::create([
            'order_id' => $deliveryOrder->id,
            'product_name' => 'Refrigerante',
            'quantity' => 1,
            'unit_price' => 110,
            'total_price' => 110,
        ]);
        OrderItem::create([
            'order_id' => $cancelledOrder->id,
            'product_name' => 'Item cancelado',
            'quantity' => 10,
            'unit_price' => 50,
            'total_price' => 500,
        ]);

        $this->actingAs($user)
            ->get('/relatorios/pdv?period=30')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Reports/Index')
                ->where('module.type', 'pdv')
                ->where('summary.revenue', 90)
                ->where('summary.orders', 1)
                ->where('summary.averageTicket', 90)
                ->where('summary.itemsSold', 2)
                ->has('channelBreakdown', 1)
                ->has('paymentBreakdown', 1)
                ->has('topProducts', 1));

        $this->actingAs($user)
            ->get('/relatorios/pdv/exportar.csv?format=sales&start=2026-12-01&end=2026-12-10')
            ->assertOk()
            ->assertDownload('relatorio-pdv-vendas-2026-12-01-2026-12-10.csv');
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

    private function createOrder(Store $store, string $code, string $channel, string $status, string $paymentMethod, float $total): Order
    {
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
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $order;
    }
}
