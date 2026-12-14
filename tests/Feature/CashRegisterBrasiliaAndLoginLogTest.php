<?php

namespace Tests\Feature;

use App\Models\CashRegister;
use App\Models\Category;
use App\Models\LoginLog;
use App\Models\Plan;
use App\Models\Product;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CashRegisterBrasiliaAndLoginLogTest extends TestCase
{
    use RefreshDatabase;

    private function createStoreAndUser(array $storeOverrides = []): array
    {
        $plan = Plan::create([
            'name' => 'Plano Teste',
            'slug' => 'plano-teste-'.uniqid(),
            'price' => 0,
            'features' => ['pdv', 'caixa', 'dashboard'],
            'is_active' => true,
        ]);

        $store = Store::create(array_merge([
            'plan_id' => $plan->id,
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Coelho Teste Ltda',
            'trade_name' => 'Coelho Teste',
            'primary_color' => '#2563eb',
            'background_color' => '#f8fafc',
            'sidebar_color' => '#0f172a',
            'accent_color' => '#10b981',
            'is_active' => true,
        ], $storeOverrides));

        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Proprietário',
            'slug' => 'owner',
            'permissions' => ['pdv', 'caixa', 'dashboard'],
            'is_system' => true,
        ]);

        $user = User::create([
            'store_id' => $store->id,
            'role_id' => $role->id,
            'name' => 'Operador Teste',
            'login' => 'operador_teste',
            'email' => 'operador@teste.com',
            'password' => Hash::make('secret123'),
            'role' => 'owner',
            'is_active' => true,
        ]);

        return [$store, $user];
    }

    public function test_pos_sale_auto_opens_register_when_within_brasilia_opening_hours(): void
    {
        // 14:00 Brasília (17:00 UTC) on a Tuesday
        Carbon::setTestNow(Carbon::create(2026, 12, 8, 17, 0, 0, 'UTC'));

        [$store, $user] = $this->createStoreAndUser([
            'enforce_opening_hours' => true,
            'opening_hours' => [
                'tue' => [
                    'open' => true,
                    'intervals' => [['start' => '08:00', 'end' => '22:00']],
                ],
            ],
        ]);

        $this->actingAs($user);

        $category = Category::create(['name' => 'Bebidas', 'slug' => 'bebidas', 'sort_order' => 1]);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Água Mineral',
            'price' => 5.00,
            'stock_quantity' => 20,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $this->assertEquals(0, CashRegister::where('status', 'open')->count());

        $this->post('/pdv/orders', [
            'channel' => 'pdv',
            'payment_method' => 'dinheiro',
            'amount_paid' => 10.00,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ])->assertSessionHas('lastOrder');

        $this->assertEquals(1, CashRegister::where('status', 'open')->count());

        Carbon::setTestNow();
    }

    public function test_pos_sale_is_blocked_when_outside_brasilia_opening_hours(): void
    {
        // 23:30 Brasília (02:30 UTC next day) on a Tuesday night
        Carbon::setTestNow(Carbon::create(2026, 12, 9, 2, 30, 0, 'UTC'));

        [$store, $user] = $this->createStoreAndUser([
            'enforce_opening_hours' => true,
            'opening_hours' => [
                'tue' => [
                    'open' => true,
                    'intervals' => [['start' => '08:00', 'end' => '22:00']],
                ],
            ],
        ]);

        $this->actingAs($user);

        $category = Category::create(['name' => 'Bebidas', 'slug' => 'bebidas', 'sort_order' => 1]);
        $product = Product::create([
            'category_id' => $category->id,
            'name' => 'Água Mineral',
            'price' => 5.00,
            'stock_quantity' => 20,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $this->post('/pdv/orders', [
            'channel' => 'pdv',
            'payment_method' => 'dinheiro',
            'amount_paid' => 10.00,
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ])->assertSessionHas('error', 'A loja está fechada fora do horário de funcionamento. Não é possível registrar vendas no momento.');

        $this->assertEquals(0, CashRegister::where('status', 'open')->count());

        Carbon::setTestNow();
    }

    public function test_login_records_ip_and_user_in_login_logs(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        $this->from('/login')
            ->withServerVariables(['REMOTE_ADDR' => '189.10.20.30'])
            ->post('/login', [
                'login' => 'operador_teste',
                'password' => 'secret123',
            ])
            ->assertRedirect(route('dashboard'));

        $this->assertDatabaseHas('login_logs', [
            'store_id' => $store->id,
            'user_id' => $user->id,
            'login' => 'operador_teste',
            'ip_address' => '189.10.20.30',
        ]);

        $this->assertSame(1, LoginLog::count());
    }
}
