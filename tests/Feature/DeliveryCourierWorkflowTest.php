<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DeliveryCourierWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_delivery_driver_registration_page_is_no_longer_available(): void
    {
        $store = $this->createStore('courier-registration-removed');
        $courier = $this->createUser($store, 'courier', ['delivery.drivers']);

        $this->actingAs($courier)
            ->get('/delivery/entregadores')
            ->assertNotFound();
    }

    public function test_courier_board_lists_only_active_and_today_delivered_orders_from_its_store(): void
    {
        $store = $this->createStore('courier-board');
        $courier = $this->createUser($store, 'courier', ['delivery.drivers']);
        $ready = $this->createOrder($store, 'ready_for_delivery', 'READY');
        $outForDelivery = $this->createOrder($store, 'out_for_delivery', 'ROUTE');
        $pending = $this->createOrder($store, 'pending', 'PENDING');
        $oldDelivered = $this->createOrder($store, 'delivered', 'OLD');
        Order::whereKey($oldDelivered->id)->update(['updated_at' => now()->subDay()]);

        $otherStore = $this->createStore('other-store');
        $foreignReady = $this->createOrder($otherStore, 'ready_for_delivery', 'FOREIGN');

        $response = $this->actingAs($courier)
            ->get('/delivery/painel-entregador')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Delivery/Courier')
                ->has('orders', 2)
                ->where('orders.0.id', $outForDelivery->id)
                ->where('orders.1.id', $ready->id));

        $response->assertDontSee($pending->code);
        $response->assertDontSee($oldDelivered->code);
        $response->assertDontSee($foreignReady->code);
    }

    public function test_courier_permission_can_dispatch_and_complete_delivery_order(): void
    {
        $store = $this->createStore('courier-transition');
        $courier = $this->createUser($store, 'courier', ['delivery.drivers']);
        $order = $this->createOrder($store, 'ready_for_delivery', 'STATUS');

        $this->actingAs($courier)
            ->get('/delivery/painel-entregador')
            ->assertOk();

        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'out_for_delivery'])
            ->assertRedirect();
        $this->assertSame('out_for_delivery', $order->fresh()->status);

        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'delivered'])
            ->assertRedirect();
        $this->assertSame('delivered', $order->fresh()->status);
    }

    public function test_delivery_operator_without_courier_permission_cannot_access_courier_panel_or_dispatch(): void
    {
        $store = $this->createStore('delivery-operator');
        $deliveryOperator = $this->createUser($store, 'delivery-operator', ['delivery']);
        $order = $this->createOrder($store, 'ready_for_delivery', 'DENIED');

        $this->actingAs($deliveryOperator)
            ->get('/delivery/painel-entregador')
            ->assertForbidden();

        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'out_for_delivery'])
            ->assertForbidden();
        $this->assertSame('ready_for_delivery', $order->fresh()->status);
    }

    private function createStore(string $suffix): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => '123456780001'.random_int(10, 99),
            'legal_name' => 'Loja '.$suffix,
            'trade_name' => 'Loja '.$suffix,
        ]);
    }

    /** @param array<int, string> $permissions */
    private function createUser(Store $store, string $suffix, array $permissions): User
    {
        $role = Role::create([
            'store_id' => $store->id,
            'name' => ucfirst($suffix),
            'slug' => $suffix.'-'.uniqid(),
            'permissions' => $permissions,
            'is_admin' => false,
        ]);

        return User::factory()->create([
            'store_id' => $store->id,
            'login' => $suffix.'-'.uniqid(),
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }

    private function createOrder(Store $store, string $status, string $code): Order
    {
        return Order::create([
            'store_id' => $store->id,
            'code' => '#'.$code.'-'.strtoupper(uniqid()),
            'channel' => 'delivery',
            'status' => $status,
            'payment_method' => 'dinheiro',
            'subtotal' => 25,
            'total' => 25,
            'delivery_address' => 'Rua das Flores, 10',
            'delivery_neighborhood' => 'Centro',
        ]);
    }
}
