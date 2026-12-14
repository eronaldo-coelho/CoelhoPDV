<?php

namespace Tests\Feature;

use App\Models\CashRegister;
use App\Models\KitchenTicket;
use App\Models\Plan;
use App\Models\Product;
use App\Models\RestaurantTable;
use App\Models\Role;
use App\Models\Store;
use App\Models\TableSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MobileApiCoverageTest extends TestCase
{
    use RefreshDatabase;

    private function actingUser(array $permissions, string $suffix): User
    {
        $plan = Plan::create(['name' => 'Plano '.$suffix, 'slug' => 'plano-'.$suffix, 'description' => 'Teste', 'price' => 99.90, 'features' => $permissions, 'max_users' => 10, 'is_active' => true]);
        $store = Store::create(['plan_id' => $plan->id, 'document_type' => 'cnpj', 'document_number' => '999888777000'.$suffix, 'legal_name' => 'Loja '.$suffix, 'trade_name' => 'Loja '.$suffix, 'primary_color' => '#2563EB', 'background_color' => '#F8FAFC', 'sidebar_color' => '#0F172A', 'accent_color' => '#10B981', 'logo_path' => null, 'is_active' => true]);
        $role = Role::create(['store_id' => $store->id, 'name' => 'Operador', 'slug' => 'operador-'.$suffix, 'permissions' => $permissions, 'is_admin' => false]);
        $user = User::factory()->create(['store_id' => $store->id, 'name' => 'Mobile '.$suffix, 'login' => 'mobile'.$suffix, 'password' => Hash::make('password'), 'role' => 'operator', 'role_id' => $role->id, 'is_active' => true]);
        Sanctum::actingAs($user, $permissions);

        return $user;
    }

    public function test_login_exposes_store_theme_and_plan_for_android(): void
    {
        $user = $this->actingUser(['pdv'], 'z9');
        $this->postJson('/api/login', ['usuario' => $user->login, 'senha' => 'password'])
            ->assertOk()
            ->assertJsonPath('loja.primary_color', '#2563EB')
            ->assertJsonPath('loja.sidebar_color', '#0F172A')
            ->assertJsonPath('loja.accent_color', '#10B981')
            ->assertJsonPath('loja.plan.slug', 'plano-z9')
            ->assertJsonPath('modulos.pdv', true);
    }

    public function test_kitchen_ticket_can_be_listed_and_updated(): void
    {
        $user = $this->actingUser(['cozinha'], 'k1');
        $table = RestaurantTable::create(['store_id' => $user->store_id, 'name' => 'Mesa K1', 'seats' => 2, 'status' => 'active']);
        $session = TableSession::create(['store_id' => $user->store_id, 'restaurant_table_id' => $table->id, 'opened_by_user_id' => $user->id, 'party_size' => 2, 'status' => TableSession::STATUS_OPEN, 'opened_at' => now()]);
        $ticket = KitchenTicket::create(['store_id' => $user->store_id, 'table_session_id' => $session->id, 'sequence' => 1, 'status' => KitchenTicket::STATUS_QUEUED, 'submitted_at' => now()]);

        $this->getJson('/api/cozinha')->assertOk()->assertJsonCount(1, 'pedidos_cozinha');
        $this->patchJson('/api/cozinha/tickets/'.$ticket->id, ['status' => KitchenTicket::STATUS_PREPARING])->assertOk()->assertJsonPath('pedido.status', KitchenTicket::STATUS_PREPARING);
    }

    public function test_sales_read_permissions_do_not_grant_inventory_mutations(): void
    {
        $user = $this->actingUser(['pdv'], 'r1');
        Product::create(['store_id' => $user->store_id, 'name' => 'Item R1', 'sku' => 'R1', 'barcode' => '123456', 'price' => 5, 'stock_quantity' => 1, 'track_stock' => true, 'is_active' => true]);

        $this->getJson('/api/produtos/codigo-barras/123456')->assertOk()->assertJsonPath('exists', true);
        $this->postJson('/api/produtos', ['name' => 'Não deve criar', 'price' => 1])->assertForbidden();
        $this->postJson('/api/produtos/codigo-barras', ['barcode' => '999999', 'name' => 'Não deve criar'])->assertForbidden();
        $this->assertDatabaseCount('products', 1);
    }

    public function test_dashboard_is_store_scoped(): void
    {
        $user = $this->actingUser(['dashboard'], 'd9');
        CashRegister::create(['store_id' => $user->store_id, 'user_id' => $user->id, 'status' => 'open', 'opening_balance' => 0, 'opened_at' => now()]);

        $this->getJson('/api/dashboard')->assertOk()->assertJsonPath('resumo.caixa_aberto', true)->assertJsonPath('loja.id', $user->store_id);
    }
}
