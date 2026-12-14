<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PermissionRoutingTest extends TestCase
{
    use RefreshDatabase;

    public function test_inventory_routes_are_hidden_and_blocked_without_inventory_permission(): void
    {
        [$user, $role] = $this->createUserWithPermissions(['dashboard', 'customers']);

        $this->actingAs($user);

        $this->get('/estoque')->assertForbidden();
        $this->get('/estoque/produtos/criar')->assertForbidden();
        $this->get('/estoque/categorias/criar')->assertForbidden();
        $this->get('/estoque/complementos')->assertForbidden();

        $this->assertSame(['dashboard', 'customers'], $role->permissions);
    }

    public function test_crm_routes_are_hidden_and_blocked_without_customers_permission(): void
    {
        [$user] = $this->createUserWithPermissions(['dashboard', 'inventory']);

        $this->actingAs($user);

        $this->get('/crm')->assertForbidden();
        $this->get('/crm/clientes/criar')->assertForbidden();
    }

    public function test_payment_settings_page_renders_for_users_with_payment_permission(): void
    {
        [$user] = $this->createUserWithPermissions(['settings.payments']);

        $this->actingAs($user)
            ->get('/configuracoes/pagamentos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('Settings/Payments'));
    }

    public function test_payment_settings_routes_are_forbidden_without_payment_permission(): void
    {
        [$user] = $this->createUserWithPermissions(['dashboard']);
        $this->actingAs($user);

        $this->get('/configuracoes/pagamentos')->assertForbidden();
        $this->postJson('/configuracoes/pagamentos', [])->assertForbidden();
    }

    public function test_digital_menu_settings_permission_does_not_grant_banner_access(): void
    {
        [$user] = $this->createUserWithPermissions(['digital_menu.settings']);

        $this->actingAs($user);

        $this->get('/cardapio-digital/configuracoes')->assertOk();
        $this->get('/configuracoes/cardapio-digital')->assertRedirect('/cardapio-digital/configuracoes');
        $this->get('/cardapio-digital/banners')->assertForbidden();
    }

    public function test_digital_menu_banner_permission_does_not_grant_settings_access(): void
    {
        [$user] = $this->createUserWithPermissions(['digital_menu.banners']);

        $this->actingAs($user);

        $this->get('/cardapio-digital/banners')->assertOk();
        $this->get('/cardapio-digital/configuracoes')->assertForbidden();
        $this->get('/configuracoes/cardapio-digital')->assertForbidden();
    }

    public function test_inventory_and_crm_routes_allow_users_with_their_permissions(): void
    {
        [$user] = $this->createUserWithPermissions(['inventory', 'customers']);

        $this->actingAs($user);

        $this->get('/estoque')->assertOk();
        $this->get('/estoque/produtos/criar')->assertOk();
        $this->get('/estoque/categorias/criar')->assertOk();
        $this->get('/estoque/complementos')->assertOk();
        $this->get('/crm')->assertOk();
        $this->get('/crm/clientes/criar')->assertOk();
    }

    public function test_kitchen_page_receives_admin_flag_and_waiter_permission_for_delivery_action(): void
    {
        [$user, $role] = $this->createUserWithPermissions(['cozinha', 'garcom']);
        $this->actingAs($user);

        $this->get('/cozinha')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Kitchen/Index')
                ->where('auth.user.is_admin', false)
                ->where('auth.permissions', ['cozinha', 'garcom']));

        $role->update(['is_admin' => true]);
        $user->refresh();
        $this->actingAs($user);

        $this->get('/cozinha')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Kitchen/Index')
                ->where('auth.user.is_admin', true));
    }

    public function test_root_redirects_to_first_permitted_sidebar_screen_when_user_lacks_dashboard_permission(): void
    {
        [$waiter] = $this->createUserWithPermissions(['salao']);

        $this->actingAs($waiter);
        $this->get('/')->assertRedirect('/mesas');
    }

    public function test_login_redirects_to_closest_permitted_sidebar_screen_after_dashboard(): void
    {
        [$operator] = $this->createUserWithPermissions(['delivery', 'pdv']);
        $operator->update(['password' => bcrypt('secret123')]);

        $response = $this->post('/login', [
            'login' => $operator->login,
            'password' => 'secret123',
        ]);

        $response->assertRedirect('/pdv');
    }

    public function test_root_returns_forbidden_when_user_has_no_permissions(): void
    {
        [$user] = $this->createUserWithPermissions([]);

        $this->actingAs($user);
        $this->get('/')->assertForbidden();
    }

    /** @return array{0: User, 1: Role} */
    private function createUserWithPermissions(array $permissions): array
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Permissões Teste Ltda',
            'trade_name' => 'Loja Permissões Teste',
        ]);

        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Perfil Restrito',
            'slug' => 'perfil-restrito-'.uniqid(),
            'permissions' => $permissions,
            'is_admin' => false,
        ]);

        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'usuario-'.uniqid(),
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        return [$user, $role];
    }
}
