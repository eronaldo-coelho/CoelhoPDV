<?php

namespace Tests\Feature;

use App\Models\CashRegister;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\CrmRecoveryLog;
use App\Models\Customer;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use App\Services\WhatsAppService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Mockery;
use Tests\TestCase;

class CouponAndCrmRecoveryTest extends TestCase
{
    use RefreshDatabase;

    private function createStoreAndUser(): array
    {
        $plan = Plan::create([
            'name' => 'Plano Completo',
            'slug' => 'plano-completo-'.uniqid(),
            'price' => 0,
            'features' => ['dashboard', 'pdv', 'caixa', 'delivery', 'whatsapp', 'inventory', 'customers', 'coupons'],
            'is_active' => true,
        ]);

        $store = Store::create([
            'plan_id' => $plan->id,
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Teste LTDA',
            'trade_name' => 'Coelho Teste',
            'email' => 'loja@teste.com',
            'phone' => '11999999999',
            'is_active' => true,
        ]);

        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Dono',
            'slug' => 'owner',
            'permissions' => ['dashboard', 'pdv', 'caixa', 'delivery', 'whatsapp', 'inventory', 'customers', 'coupons'],
            'is_system' => true,
        ]);

        $user = User::create([
            'store_id' => $store->id,
            'role_id' => $role->id,
            'name' => 'Lojista Teste',
            'login' => 'lojista_'.uniqid(),
            'email' => 'lojista_'.uniqid().'@teste.com',
            'password' => Hash::make('password'),
            'role' => 'owner',
            'is_active' => true,
        ]);

        return [$store, $user];
    }

    public function test_store_owner_can_crud_and_toggle_coupons(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        $this->actingAs($user)
            ->post('/cupons', [
                'code' => '15off',
                'name' => 'Volte Sempre 15%',
                'description' => '15% de desconto até R$ 25',
                'discount_type' => 'percentage',
                'discount_value' => 15,
                'max_discount_amount' => 25,
                'min_order_value' => 50,
                'max_uses' => 100,
                'max_uses_per_customer' => 2,
                'first_order_only' => false,
                'applicable_channels' => 'all',
                'expires_at' => now()->addDays(30)->format('Y-m-d\TH:i'),
                'is_active' => true,
            ])
            ->assertRedirect('/cupons');

        $coupon = Coupon::withoutGlobalScopes()->where('store_id', $store->id)->firstOrFail();
        $this->assertSame('15OFF', $coupon->code);
        $this->assertSame('percentage', $coupon->discount_type);
        $this->assertEquals(25.0, (float) $coupon->max_discount_amount);
        $this->assertEquals(50.0, (float) $coupon->min_order_value);
        $this->assertSame(100, $coupon->max_uses);

        $this->actingAs($user)
            ->patch("/cupons/{$coupon->id}/toggle")
            ->assertRedirect();

        $this->assertFalse($coupon->fresh()->is_active);

        $this->actingAs($user)
            ->put("/cupons/{$coupon->id}", [
                'code' => 'CODIGO15',
                'name' => 'Código 15 Reais',
                'discount_type' => 'fixed',
                'discount_value' => 15,
                'min_order_value' => 60,
                'applicable_channels' => 'delivery',
                'is_active' => true,
            ])
            ->assertRedirect('/cupons');

        $coupon->refresh();
        $this->assertSame('CODIGO15', $coupon->code);
        $this->assertSame('fixed', $coupon->discount_type);
        $this->assertSame('delivery', $coupon->applicable_channels);
    }

    public function test_coupon_validation_enforces_rules_and_caps(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        $coupon = Coupon::create([
            'store_id' => $store->id,
            'code' => 'VOLTA15',
            'name' => '15% limitado a R$ 20',
            'discount_type' => 'percentage',
            'discount_value' => 15,
            'max_discount_amount' => 20,
            'min_order_value' => 50,
            'max_uses' => 1,
            'applicable_channels' => 'all',
            'is_active' => true,
        ]);

        // Below min_order_value
        $this->actingAs($user)
            ->postJson('/cupons/validar', [
                'code' => 'VOLTA15',
                'subtotal' => 40,
                'channel' => 'pdv',
            ])
            ->assertStatus(422)
            ->assertJson(['valid' => false]);

        // Valid and capped at R$ 20 (15% of 200 = 30 -> capped at 20)
        $this->actingAs($user)
            ->postJson('/cupons/validar', [
                'code' => 'VOLTA15',
                'subtotal' => 200,
                'channel' => 'pdv',
            ])
            ->assertOk()
            ->assertJson([
                'valid' => true,
                'discount' => 20,
            ]);

        // Expired coupon
        $coupon->update(['expires_at' => now()->subMinute()]);
        $this->actingAs($user)
            ->postJson('/cupons/validar', [
                'code' => 'VOLTA15',
                'subtotal' => 200,
                'channel' => 'pdv',
            ])
            ->assertStatus(422);
    }

    public function test_pdv_and_delivery_orders_redeem_coupon_and_track_usage(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        CashRegister::create([
            'store_id' => $store->id,
            'user_id' => $user->id,
            'status' => 'open',
            'opening_balance' => 100,
            'opened_at' => now(),
        ]);

        $category = Category::create([
            'store_id' => $store->id,
            'name' => 'Lanches',
            'slug' => 'lanches',
        ]);

        $product = Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Burger Artesanal',
            'price' => 50.00,
            'cost_price' => 20.00,
            'track_stock' => true,
            'stock_quantity' => 50,
            'is_active' => true,
        ]);

        $customer = Customer::create([
            'store_id' => $store->id,
            'name' => 'Maria Silva',
            'phone' => '11988887777',
        ]);

        $coupon = Coupon::create([
            'store_id' => $store->id,
            'code' => 'PROMO10',
            'name' => 'R$ 10 OFF',
            'discount_type' => 'fixed',
            'discount_value' => 10,
            'min_order_value' => 40,
            'max_uses' => 2,
            'max_uses_per_customer' => 1,
            'applicable_channels' => 'all',
            'is_active' => true,
        ]);

        // PDV and Delivery pages receive availableCoupons automatically
        $this->actingAs($user)
            ->get('/delivery/novo')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Delivery/Create')
                ->has('availableCoupons', 1)
                ->where('availableCoupons.0.code', 'PROMO10')
            );

        // PDV sale using PROMO10
        $this->actingAs($user)
            ->post('/pdv/orders', [
                'channel' => 'pdv',
                'customer_id' => $customer->id,
                'payment_method' => 'pix',
                'coupon_code' => 'PROMO10',
                'items' => [
                    ['product_id' => $product->id, 'quantity' => 1],
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('lastOrder');

        $order = Order::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertSame($coupon->id, $order->coupon_id);
        $this->assertSame('PROMO10', $order->coupon_code);
        $this->assertEquals(10.0, (float) $order->discount);
        $this->assertEquals(40.0, (float) $order->total);

        $this->assertSame(1, $coupon->fresh()->used_count);
        $this->assertSame(1, CouponRedemption::withoutGlobalScopes()->where('coupon_id', $coupon->id)->count());

        // Same customer trying to reuse PROMO10 (max_uses_per_customer = 1) should fail validation
        $this->actingAs($user)
            ->postJson('/cupons/validar', [
                'code' => 'PROMO10',
                'subtotal' => 50,
                'channel' => 'delivery',
                'customer_id' => $customer->id,
            ])
            ->assertStatus(422);
    }

    public function test_crm_recovery_lists_inactive_customers_and_sends_whatsapp_with_coupon(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        $inactiveCustomer = Customer::create([
            'store_id' => $store->id,
            'name' => 'João Inativo',
            'phone' => '11977776666',
            'last_order_at' => now()->subDays(20),
            'orders_count' => 3,
            'total_spent' => 180.00,
        ]);

        $recentCustomer = Customer::create([
            'store_id' => $store->id,
            'name' => 'Ana Recente',
            'phone' => '11966665555',
            'last_order_at' => now()->subDays(3),
            'orders_count' => 1,
            'total_spent' => 50.00,
        ]);

        $coupon = Coupon::create([
            'store_id' => $store->id,
            'code' => 'VOLTA15',
            'name' => '15% de volta',
            'discount_type' => 'percentage',
            'discount_value' => 15,
            'applicable_channels' => 'all',
            'is_active' => true,
        ]);

        $this->actingAs($user)
            ->get('/crm/recuperacao?days=15')
            ->assertOk();

        $mockWhatsApp = Mockery::mock(WhatsAppService::class);
        $mockWhatsApp->shouldReceive('getStatus')
            ->once()
            ->with(WhatsAppService::sessionKeyForStore($store->id))
            ->andReturn(['status' => 'connected']);
        $mockWhatsApp->shouldReceive('sendMessage')
            ->once()
            ->withArgs(function (string $sessionKey, string $phone, string $message) use ($store): bool {
                return $sessionKey === WhatsAppService::sessionKeyForStore($store->id)
                    && str_contains($message, 'João')
                    && str_contains($message, 'VOLTA15');
            })
            ->andReturn(true);

        $this->app->instance(WhatsAppService::class, $mockWhatsApp);

        $this->actingAs($user)
            ->post('/crm/recuperacao/enviar', [
                'customer_ids' => [$inactiveCustomer->id],
                'coupon_id' => $coupon->id,
                'message' => 'Olá, {nome}! Faz {dias} dias que você não faz um pedido na {loja} e estamos com saudade! Preparamos o cupom exclusivo *{cupom}* ({desconto}) para você aproveitar hoje. Válido até {validade} ({minimo}). Te esperamos!',
            ])
            ->assertRedirect();

        $log = CrmRecoveryLog::withoutGlobalScopes()->firstOrFail();
        $this->assertSame($inactiveCustomer->id, $log->customer_id);
        $this->assertSame($coupon->id, $log->coupon_id);
        $this->assertSame('VOLTA15', $log->coupon_code);
        $this->assertSame('sent', $log->status);
        $this->assertStringContainsString('VOLTA15', $log->message);
        $this->assertStringContainsString('15%', $log->message);
        $this->assertStringContainsString('Coelho Teste', $log->message);
        $this->assertStringNotContainsString('{cupom}', $log->message);
        $this->assertStringNotContainsString('{desconto}', $log->message);
        $this->assertStringNotContainsString('{validade}', $log->message);
        $this->assertStringNotContainsString('{minimo}', $log->message);
    }
}
