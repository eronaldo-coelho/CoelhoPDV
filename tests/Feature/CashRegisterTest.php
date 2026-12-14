<?php

namespace Tests\Feature;

use App\Models\CashRegister;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CashRegisterTest extends TestCase
{
    use RefreshDatabase;

    private function createAuthenticatedStoreUser(): User
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Coelho Teste Ltda',
            'trade_name' => 'Coelho Teste',
            'primary_color' => '#2563eb',
            'background_color' => '#f8fafc',
            'sidebar_color' => '#0f172a',
            'accent_color' => '#10b981',
        ]);

        $user = User::factory()->create([
            'store_id' => $store->id,
            'role' => 'admin',
        ]);
        $this->assertTrue($user->is_active);

        $this->actingAs($user);

        return $user;
    }

    public function test_cash_register_open_supply_withdrawal_sale_and_close_flow(): void
    {
        $this->createAuthenticatedStoreUser();

        // 1. Page renders
        $this->get('/caixa')->assertStatus(200);

        // 2. Open cash register with R$ 100.00
        $this->post('/caixa/abrir', [
            'opening_balance' => 100.00,
            'notes' => 'Abertura manhã',
        ])->assertSessionHas('success');

        $register = CashRegister::where('status', 'open')->first();
        $this->assertNotNull($register);
        $this->assertEquals(100.00, (float) $register->opening_balance);

        // 3. Register supply (+50.00) and withdrawal (-20.00)
        $this->post('/caixa/movimento', [
            'type' => 'supply',
            'amount' => 50.00,
            'description' => 'Reforço de troco',
        ])->assertSessionHas('success');

        $this->post('/caixa/movimento', [
            'type' => 'withdrawal',
            'amount' => 20.00,
            'description' => 'Pagamento motoboy',
        ])->assertSessionHas('success');

        // 4. Make a PDV cash sale of R$ 30.00
        $category = Category::create(['name' => 'Bebidas', 'slug' => 'bebidas', 'sort_order' => 1]);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Refrigerante Lata',
            'sku' => 'REF-001',
            'price' => 15.00,
            'stock_quantity' => 10,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $this->post('/pdv/orders', [
            'channel' => 'pdv',
            'payment_method' => 'dinheiro',
            'amount_paid' => 50.00,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ])->assertSessionHas('lastOrder', fn (array $order): bool => isset($order['id']));

        $order = Order::latest('id')->firstOrFail();
        $this->get('/pdv')->assertInertia(fn (Assert $page) => $page
            ->where('flash.lastOrder.id', $order->id)
            ->where('flash.lastOrder.code', $order->code));

        // Expected cash balance: 100 + 50 - 20 + 30 = 160.00
        $this->assertDatabaseHas('cash_movements', [
            'cash_register_id' => $register->id,
            'type' => 'sale',
            'payment_method' => 'dinheiro',
            'amount' => 30.00,
        ]);

        // 5. Close cash register with R$ 160.00
        $this->post('/caixa/fechar', [
            'closing_balance' => 160.00,
            'notes' => 'Fechamento ok',
        ])->assertSessionHas('success');

        $register->refresh();
        $this->assertEquals('closed', $register->status);
        $this->assertEquals(160.00, (float) $register->expected_balance);
        $this->assertEquals(160.00, (float) $register->closing_balance);
        $this->assertEquals(0.00, (float) $register->difference);
    }
}
