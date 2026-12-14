<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CoelhoPdvTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_coelhopdv_inertia_pages_render(): void
    {
        $this->seed();
        $this->authenticateStoreAdmin();

        $this->get('/')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Dashboard/Index'));
        $this->get('/pdv')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Pos/Index'));
        $this->get('/estoque')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Inventory/Index'));
        $this->get('/delivery')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Delivery/Index'));
        $this->get('/crm')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Crm/Index'));
    }

    public function test_inventory_and_pos_products_follow_category_display_order(): void
    {
        $store = $this->authenticateStoreAdmin();
        $beverages = Category::create([
            'store_id' => $store->id,
            'name' => 'Bebidas',
            'slug' => 'bebidas-ordenacao',
            'sort_order' => 2,
        ]);
        $snacks = Category::create([
            'store_id' => $store->id,
            'name' => 'Lanches',
            'slug' => 'lanches-ordenacao',
            'sort_order' => 1,
        ]);
        $snackProduct = Product::create([
            'store_id' => $store->id,
            'category_id' => $snacks->id,
            'name' => 'X-Tudo',
            'price' => 25,
            'is_active' => true,
            'channel' => 'both',
        ]);
        $beverageProduct = Product::create([
            'store_id' => $store->id,
            'category_id' => $beverages->id,
            'name' => 'Água',
            'price' => 4,
            'is_active' => true,
            'channel' => 'both',
        ]);

        $this->get('/estoque')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('products.0.id', $snackProduct->id)
            ->where('products.1.id', $beverageProduct->id)
            ->where('categories.0.id', $snacks->id)
        );

        $this->get('/pdv')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('products.0.id', $snackProduct->id)
            ->where('products.1.id', $beverageProduct->id)
            ->where('categories.0.id', $snacks->id)
        );

        $this->get('/delivery/novo')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('products.0.id', $snackProduct->id)
            ->where('products.1.id', $beverageProduct->id)
        );
    }

    public function test_category_can_be_saved_without_an_icon(): void
    {
        $store = $this->authenticateStoreAdmin();

        $this->post('/estoque/categories', [
            'name' => 'Sem ícone',
            'icon' => null,
            'sort_order' => 3,
        ])->assertRedirect('/estoque');

        $category = Category::where('store_id', $store->id)->where('name', 'Sem ícone')->firstOrFail();
        $this->assertSame('package', $category->icon);

        $this->put('/estoque/categories/'.$category->id, [
            'name' => $category->name,
            'icon' => null,
            'sort_order' => 3,
        ])->assertRedirect('/estoque');

        $this->assertSame('package', $category->fresh()->icon);
    }

    public function test_order_receipt_uses_store_trade_name_instead_of_platform_name(): void
    {
        $store = new Store([
            'legal_name' => 'Mercado Exemplo Ltda.',
            'trade_name' => 'Mercado Exemplo',
        ]);
        $order = (object) [
            'store' => $store,
            'code' => 'PED-001',
            'created_at' => now(),
            'customer' => null,
            'delivery_address' => null,
            'items' => collect(),
            'subtotal' => 0,
            'delivery_fee' => 0,
            'discount' => 0,
            'total' => 0,
            'paid_amount' => 0,
            'payment_method' => null,
            'change_amount' => 0,
        ];

        $html = view('pdf.order-receipt', [
            'order' => $order,
            'title' => 'CUPOM NÃO FISCAL',
            'type' => 'cupom_nao_fiscal',
        ])->render();

        $this->assertStringContainsString('Mercado Exemplo', $html);
        $this->assertStringNotContainsString('CoelhoPDV', $html);
    }

    public function test_pos_sale_decrements_stock_and_updates_crm_customer(): void
    {
        $this->authenticateStoreAdmin();
        $this->post('/caixa/abrir', ['opening_balance' => 0])->assertSessionHas('success');

        $category = Category::create(['name' => 'Lanches', 'slug' => 'lanches']);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Coelho Burger',
            'sku' => 'CB-001',
            'price' => 30.00,
            'cost_price' => 12.00,
            'stock_quantity' => 10,
            'min_stock' => 2,
            'unit' => 'un',
            'track_stock' => true,
            'is_active' => true,
        ]);

        $customer = Customer::create([
            'name' => 'Ana Teste',
            'phone' => '(11) 99999-0000',
            'segment' => 'novo',
        ]);

        $response = $this->post('/pdv/orders', [
            'channel' => 'pdv',
            'customer_id' => $customer->id,
            'payment_method' => 'dinheiro',
            'discount' => 5.00,
            'amount_paid' => 60.00,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('lastOrder');

        $product->refresh();
        $customer->refresh();

        $this->assertSame(8, $product->stock_quantity);
        $this->assertSame(1, $customer->orders_count);
        $this->assertEquals(55.00, $customer->total_spent);
        $this->assertSame(55, $customer->loyalty_points);

        $order = Order::first();
        $this->assertNotNull($order);
        $this->assertEquals(55.00, $order->total);
        $this->assertEquals(5.00, $order->change_amount);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id,
            'type' => 'sale',
            'quantity' => -2,
        ]);
    }

    public function test_pos_prevents_selling_more_than_available_stock(): void
    {
        $this->authenticateStoreAdmin();
        $this->post('/caixa/abrir', ['opening_balance' => 0])->assertSessionHas('success');

        $product = Product::create([
            'name' => 'Brownie Limitado',
            'sku' => 'BR-01',
            'price' => 15.00,
            'stock_quantity' => 1,
            'min_stock' => 1,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $response = $this->post('/pdv/orders', [
            'channel' => 'pdv',
            'payment_method' => 'pix',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 3],
            ],
        ]);

        $response->assertSessionHasErrors('items');
        $this->assertSame(1, $product->fresh()->stock_quantity);
    }

    public function test_inventory_product_creation_and_stock_adjustment(): void
    {
        $this->authenticateStoreAdmin();

        $this->post('/estoque/products', [
            'name' => 'Refrigerante Cola',
            'sku' => 'REF-01',
            'price' => 8.00,
            'cost_price' => 3.50,
            'stock_quantity' => 20,
            'min_stock' => 5,
            'unit' => 'un',
            'track_stock' => true,
            'is_active' => true,
        ])->assertRedirect();

        $product = Product::where('sku', 'REF-01')->firstOrFail();
        $this->assertSame(20, $product->stock_quantity);

        $this->post("/estoque/products/{$product->id}/adjust", [
            'type' => 'in',
            'quantity' => 15,
            'reason' => 'Reposição fornecedor',
        ])->assertRedirect();

        $this->assertSame(35, $product->fresh()->stock_quantity);
    }

    public function test_delivery_order_creation_and_status_pipeline(): void
    {
        $this->authenticateStoreAdmin();

        $product = Product::create([
            'name' => 'Combo Delivery',
            'sku' => 'DEL-01',
            'price' => 50.00,
            'stock_quantity' => 10,
            'min_stock' => 2,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $this->post('/delivery/orders', [
            'payment_method' => 'pix',
            'delivery_fee' => 8.00,
            'delivery_address' => 'Rua Teste, 123',
            'delivery_neighborhood' => 'Centro',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ])->assertRedirect();

        $order = Order::where('channel', 'delivery')->firstOrFail();
        $this->assertSame('pending', $order->status);
        $this->assertEquals(58.00, $order->total);

        $this->patch("/delivery/orders/{$order->id}/status", [
            'status' => 'preparing',
        ])->assertRedirect();

        $this->patch("/delivery/orders/{$order->id}/status", [
            'status' => 'out_for_delivery',
        ])->assertRedirect();

        $order->refresh();
        $this->assertSame('out_for_delivery', $order->status);
    }

    public function test_crm_customer_creation_and_update(): void
    {
        $this->authenticateStoreAdmin();

        $this->post('/crm/customers', [
            'first_name' => 'Carlos',
            'last_name' => 'CRM',
            'phone' => '(11) 98888-7777',
            'email' => 'carlos@example.com',
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Centro',
            'street' => 'Rua das Flores',
            'number' => '100',
        ])->assertRedirect();

        $customer = Customer::where('first_name', 'Carlos')->firstOrFail();

        $this->put("/crm/customers/{$customer->id}", [
            'first_name' => 'Carlos',
            'last_name' => 'Atualizado',
            'phone' => '(11) 98888-7777',
            'email' => 'carlos@example.com',
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Centro',
            'street' => 'Rua das Flores',
            'number' => '100',
        ])->assertRedirect();

        $this->assertSame('Carlos Atualizado', $customer->fresh()->name);
        $this->assertSame('novo', $customer->fresh()->segment);
    }

    private function authenticateStoreAdmin(): Store
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Coelho Teste Ltda',
            'trade_name' => 'Loja Coelho Teste',
        ]);

        $this->actingAs(User::factory()->create([
            'store_id' => $store->id,
            'login' => 'coelho-admin',
            'role' => 'admin',
        ]));

        return $store;
    }
}
