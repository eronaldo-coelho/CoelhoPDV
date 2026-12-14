<?php

namespace Tests\Feature;

use App\Models\KitchenTicket;
use App\Models\Order;
use App\Models\Product;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DeliveryKitchenWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_delivery_only_operator_must_wait_for_kitchen_to_mark_order_ready_before_dispatch(): void
    {
        [$deliveryUser, $kitchenUser, $store, $order] = $this->createWorkflow(['delivery', 'delivery.drivers']);
        $this->actingAs($deliveryUser);

        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'preparing'])->assertRedirect();

        $ticket = KitchenTicket::query()->where('order_id', $order->id)->firstOrFail();
        $this->assertSame(KitchenTicket::STATUS_QUEUED, $ticket->status);
        $this->assertNull($ticket->table_session_id);
        $this->assertDatabaseHas('kitchen_ticket_items', [
            'kitchen_ticket_id' => $ticket->id,
            'product_name' => 'Combo de Delivery',
            'quantity' => 2,
        ]);

        $this->from('/delivery')->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'out_for_delivery'])
            ->assertSessionHasErrors('status');
        $this->assertSame('preparing', $order->fresh()->status);

        $this->actingAs($kitchenUser);
        $this->get('/cozinha')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Kitchen/Index')
            ->where('tickets.0.order.code', $order->code)
            ->where('tickets.0.status', KitchenTicket::STATUS_QUEUED));

        $this->patch('/cozinha/tickets/'.$ticket->id, ['status' => KitchenTicket::STATUS_PREPARING])->assertRedirect();
        $this->patch('/cozinha/tickets/'.$ticket->id, ['status' => KitchenTicket::STATUS_READY])->assertRedirect();
        $this->assertSame('ready_for_delivery', $order->fresh()->status);

        $deliveryUserWithoutCourierPermission = $this->createUser($store, 'delivery-restricted', ['delivery']);
        $this->actingAs($deliveryUserWithoutCourierPermission);
        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'out_for_delivery'])->assertForbidden();

        $courierUser = $this->createUser($store, 'courier', ['delivery.drivers']);
        $this->actingAs($courierUser);
        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'out_for_delivery'])->assertRedirect();

        $this->assertSame('out_for_delivery', $order->fresh()->status);
        $this->assertSame(KitchenTicket::STATUS_SERVED, $ticket->fresh()->status);
    }

    public function test_operator_with_delivery_and_kitchen_permissions_can_dispatch_directly(): void
    {
        [$deliveryUser, , , $order] = $this->createWorkflow(['delivery', 'cozinha', 'delivery.drivers']);
        $this->actingAs($deliveryUser);

        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'preparing'])->assertRedirect();
        $this->patch('/delivery/orders/'.$order->id.'/status', ['status' => 'out_for_delivery'])->assertRedirect();

        $this->assertSame('out_for_delivery', $order->fresh()->status);
        $this->assertSame(KitchenTicket::STATUS_SERVED, KitchenTicket::where('order_id', $order->id)->firstOrFail()->status);
    }

    /** @return array{0: User, 1: User, 2: Store, 3: Order} */
    private function createWorkflow(array $deliveryPermissions = ['delivery']): array
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fluxo Delivery Ltda',
            'trade_name' => 'Loja Fluxo Delivery',
        ]);

        $deliveryUser = $this->createUser($store, 'delivery', $deliveryPermissions);
        $kitchenUser = $this->createUser($store, 'kitchen', ['cozinha']);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Combo de Delivery',
            'sku' => 'DELIVERY-'.uniqid(),
            'price' => 12,
            'is_active' => true,
            'channel' => 'both',
        ]);
        $order = Order::create([
            'store_id' => $store->id,
            'code' => '#CP-'.uniqid(),
            'user_id' => $deliveryUser->id,
            'channel' => 'delivery',
            'status' => 'pending',
            'payment_method' => 'dinheiro',
            'subtotal' => 24,
            'total' => 24,
            'delivery_address' => 'Rua Teste, 10',
        ]);
        $order->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 2,
            'unit_price' => 12,
            'total_price' => 24,
        ]);

        return [$deliveryUser, $kitchenUser, $store, $order];
    }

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
}
