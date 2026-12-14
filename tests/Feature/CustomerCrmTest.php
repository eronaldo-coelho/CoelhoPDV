<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CustomerCrmTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_profile_requires_first_and_last_name_and_a_valid_phone(): void
    {
        $this->authenticateStoreUser();

        $this->post('/crm/customers', [
            'first_name' => '',
            'last_name' => '',
            'phone' => '123',
        ])->assertSessionHasErrors(['first_name', 'last_name', 'phone']);
    }

    public function test_customer_profile_saves_personal_details_and_system_metadata(): void
    {
        $user = $this->authenticateStoreUser();

        $this->post('/crm/customers', [
            'first_name' => 'Maria',
            'last_name' => 'Oliveira',
            'phone' => '(11) 99999-0000',
            'email' => 'maria@example.com',
            'document' => '529.982.247-25',
            'birth_date' => '1990-04-15',
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Centro',
            'street' => 'Rua das Flores',
            'number' => '100',
            'preferred_name' => 'Mari',
            'profession' => 'Designer',
            'company' => 'Estúdio Azul',
            'customer_source' => 'Instagram',
            'preferred_channel' => 'whatsapp',
        ])->assertRedirect()->assertSessionHas('success');

        $customer = Customer::where('email', 'maria@example.com')->firstOrFail();

        $this->assertSame('Maria Oliveira', $customer->name);
        $this->assertSame('Maria', $customer->first_name);
        $this->assertSame('Oliveira', $customer->last_name);
        $this->assertSame($user->store_id, $customer->store_id);
        $this->assertSame($user->id, $customer->created_by);
        $this->assertTrue($customer->is_active);
        $this->assertSame('novo', $customer->segment);

        $this->get('/crm')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Crm/Index')
            ->has('customers', 1)
            ->where('customers.0.name', 'Maria Oliveira')
            ->where('customers.0.first_name', 'Maria'));

        $this->put("/crm/customers/{$customer->id}", [
            'first_name' => 'Maria Clara',
            'last_name' => 'Oliveira',
            'phone' => '(11) 99999-0000',
            'email' => 'maria.clara@example.com',
            'document' => '529.982.247-25',
            'is_active' => false,
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Centro',
            'street' => 'Rua das Flores',
            'number' => '100',
        ])->assertRedirect();

        $this->assertSame('Maria Clara Oliveira', $customer->fresh()->name);
        $this->assertSame('maria.clara@example.com', $customer->fresh()->email);
        $this->assertFalse($customer->fresh()->is_active);
    }

    public function test_customer_profile_rejects_an_invalid_cpf(): void
    {
        $this->authenticateStoreUser();

        $this->post('/crm/customers', [
            'first_name' => 'Ana',
            'last_name' => 'Teste',
            'phone' => '(11) 99999-1111',
            'document' => '111.111.111-11',
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Centro',
            'street' => 'Rua das Flores',
            'number' => '100',
        ])->assertSessionHasErrors(['document']);

        $this->assertDatabaseMissing('customers', ['phone' => '(11) 99999-1111']);
    }

    public function test_delivery_uses_a_saved_address_snapshot_and_only_counts_fulfilled_orders(): void
    {
        $this->authenticateStoreUser();
        $customer = $this->createCustomer();

        $this->post("/crm/customers/{$customer->id}/addresses", [
            ...$this->validAddress(),
            'label' => 'Casa',
        ])->assertRedirect();
        $primaryAddress = $customer->addresses()->firstOrFail();

        $this->post("/crm/customers/{$customer->id}/addresses", [
            ...$this->validAddress(),
            'label' => 'Trabalho',
            'street' => 'Avenida Central',
            'number' => '250',
            'is_primary' => true,
        ])->assertRedirect();
        $workAddress = $customer->addresses()->where('label', 'Trabalho')->firstOrFail();

        $this->assertFalse($primaryAddress->fresh()->is_primary);
        $this->assertTrue($workAddress->is_primary);

        $product = Product::create([
            'name' => 'Produto Delivery',
            'sku' => 'CRM-DEL-01',
            'price' => 10,
            'stock_quantity' => 5,
            'track_stock' => false,
            'is_active' => true,
        ]);

        $this->post('/delivery/orders', [
            'customer_id' => $customer->id,
            'customer_address_id' => $workAddress->id,
            'payment_method' => 'pix',
            'delivery_fee' => 5,
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertRedirect();

        $order = Order::where('channel', 'delivery')->firstOrFail();
        $this->assertSame('Avenida Central', $order->delivery_address_snapshot['street']);
        $this->assertSame('Centro', $order->delivery_neighborhood);
        $this->assertSame(0, $customer->fresh()->orders_count);
        $this->assertSame(0.0, $customer->fresh()->total_spent);

        $this->put("/crm/customers/{$customer->id}/addresses/{$workAddress->id}", [
            ...$this->validAddress(),
            'label' => 'Trabalho',
            'street' => 'Rua Alterada',
            'number' => '251',
            'is_primary' => true,
        ])->assertRedirect();

        $this->assertSame('Avenida Central', $order->fresh()->delivery_address_snapshot['street']);

        $this->patch("/delivery/orders/{$order->id}/status", ['status' => 'preparing'])->assertRedirect();
        $this->patch("/delivery/orders/{$order->id}/status", ['status' => 'out_for_delivery'])->assertRedirect();
        $this->patch("/delivery/orders/{$order->id}/status", ['status' => 'delivered'])->assertRedirect();

        $this->assertSame(1, $customer->fresh()->orders_count);
        $this->assertSame(15.0, $customer->fresh()->total_spent);

        $this->delete("/crm/customers/{$customer->id}/addresses/{$workAddress->id}")->assertRedirect();
        $this->assertDatabaseMissing('customer_addresses', ['id' => $workAddress->id]);
        $this->assertTrue($primaryAddress->fresh()->is_primary);
        $this->assertSame('Avenida Central', $order->fresh()->delivery_address_snapshot['street']);

        $cancelledProduct = Product::create([
            'name' => 'Pedido cancelado',
            'sku' => 'CRM-DEL-02',
            'price' => 10,
            'stock_quantity' => 5,
            'track_stock' => false,
            'is_active' => true,
        ]);
        $this->post('/delivery/orders', [
            'customer_id' => $customer->id,
            'delivery_address' => 'Endereço digitado, 1',
            'payment_method' => 'pix',
            'items' => [['product_id' => $cancelledProduct->id, 'quantity' => 1]],
        ])->assertRedirect();
        $cancelledOrder = Order::where('channel', 'delivery')->where('status', 'pending')->firstOrFail();
        $this->patch("/delivery/orders/{$cancelledOrder->id}/status", ['status' => 'cancelled'])->assertRedirect();

        $this->assertSame(1, $customer->fresh()->orders_count);
        $this->assertSame(15.0, $customer->fresh()->total_spent);
    }

    public function test_cash_pdv_sale_is_rejected_when_received_amount_is_below_total(): void
    {
        $this->authenticateStoreUser();

        $this->post('/caixa/abrir', ['opening_balance' => 0])->assertSessionHas('success');
        $product = Product::create([
            'name' => 'Produto de quatro reais',
            'sku' => 'CASH-004',
            'price' => 4,
            'stock_quantity' => 5,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $this->post('/pdv/orders', [
            'channel' => 'pdv',
            'payment_method' => 'dinheiro',
            'amount_paid' => 2,
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertSessionHasErrors(['amount_paid']);

        $this->assertSame(5, $product->fresh()->stock_quantity);
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('cash_movements', 1);
    }

    public function test_address_cannot_be_managed_through_a_different_customer(): void
    {
        $this->authenticateStoreUser();
        $customer = $this->createCustomer();
        $otherCustomer = $this->createCustomer('Outra Cliente', 'outra@example.com');
        $address = $customer->addresses()->create($this->validAddress());

        $this->put("/crm/customers/{$otherCustomer->id}/addresses/{$address->id}", [
            ...$this->validAddress(),
            'street' => 'Tentativa indevida',
        ])->assertNotFound();

        $this->assertSame('Rua das Flores', $address->fresh()->street);
    }

    private function authenticateStoreUser(): User
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja CRM Teste Ltda',
            'trade_name' => 'Loja CRM Teste',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);

        $this->actingAs($user);

        return $user;
    }

    private function createCustomer(string $name = 'Cliente CRM', string $email = 'cliente@example.com'): Customer
    {
        return Customer::create([
            'name' => $name,
            'first_name' => explode(' ', $name, 2)[0],
            'last_name' => explode(' ', $name, 2)[1] ?? 'Teste',
            'phone' => '(11) 99999-2222',
            'email' => $email,
            'segment' => 'novo',
        ]);
    }

    /** @return array<string, string> */
    private function validAddress(): array
    {
        return [
            'label' => 'Casa',
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Centro',
            'street' => 'Rua das Flores',
            'number' => '100',
        ];
    }
}
