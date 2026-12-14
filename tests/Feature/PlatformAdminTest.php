<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PlatformAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'platform_admin.username' => 'platform-owner',
            'platform_admin.password' => 'test-only-password',
            'platform_admin.login_attempts' => 5,
        ]);
    }

    public function test_tenant_user_cannot_access_platform_admin_dashboard(): void
    {
        [, $user] = $this->createStoreAndUser();

        $this->actingAs($user)
            ->get('/admin')
            ->assertRedirect('/admin/entrar');
    }

    public function test_platform_admin_can_sign_in_and_view_dashboard(): void
    {
        $this->post('/admin/entrar', [
            'username' => 'platform-owner',
            'password' => 'test-only-password',
        ])->assertRedirect('/admin');

        $this->assertDatabaseHas('platform_admin_audits', ['action' => 'login.succeeded']);
        $this->get('/admin')->assertOk()->assertInertia(fn ($page) => $page->component('PlatformAdmin/Dashboard'));
    }

    public function test_platform_admin_can_manage_store_subscription_and_permissions(): void
    {
        [$store] = $this->createStoreAndUser();
        $nextPlan = Plan::create([
            'name' => 'Plano Avançado',
            'slug' => 'plano-avancado',
            'price' => 129.90,
            'features' => ['dashboard', 'inventory'],
            'is_active' => true,
        ]);

        $this->withSession($this->platformAdminSession())
            ->from('/admin/lojas/'.$store->id)
            ->put('/admin/lojas/'.$store->id, [
                'plan_id' => $nextPlan->id,
                'plan_price_override' => '99.90',
                'plan_expires_at' => now()->addMonth()->toDateString(),
                'plan_features_override' => ['dashboard', 'pdv'],
                'is_active' => false,
            ])
            ->assertRedirect('/admin/lojas/'.$store->id);

        $store->refresh();
        $this->assertSame($nextPlan->id, $store->plan_id);
        $this->assertSame('99.90', $store->plan_price_override);
        $this->assertSame(['dashboard', 'pdv'], $store->plan_features_override);
        $this->assertFalse($store->is_active);
        $this->assertDatabaseHas('platform_admin_audits', ['action' => 'store.updated', 'store_id' => $store->id]);
    }

    public function test_blocked_store_cannot_start_web_or_api_sessions(): void
    {
        [$store, $user] = $this->createStoreAndUser(['is_active' => false]);

        $this->post('/login', ['login' => $user->login, 'password' => 'secret123'])
            ->assertSessionHasErrors('login');

        $this->postJson('/api/login', ['usuario' => $user->login, 'senha' => 'secret123'])
            ->assertForbidden();

        $this->assertDatabaseMissing('login_logs', ['user_id' => $user->id]);

        $this->assertSame($store->id, $user->store_id);
    }

    public function test_existing_session_is_ended_when_store_is_suspended(): void
    {
        [, $user] = $this->createStoreAndUser(['is_active' => false]);

        $this->actingAs($user)
            ->get('/dashboard')
            ->assertRedirect('/login');

        $this->assertGuest();
    }

    public function test_web_login_rejects_accounts_without_a_store(): void
    {
        [, $user] = $this->createStoreAndUser();
        $user->forceFill(['store_id' => null])->save();

        $this->from('/login')
            ->post('/login', ['login' => $user->login, 'password' => 'secret123'])
            ->assertSessionHasErrors('login');

        $this->assertGuest();
    }

    public function test_platform_admin_login_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->from('/admin/entrar')
                ->post('/admin/entrar', ['username' => 'incorrect', 'password' => 'incorrect'])
                ->assertSessionHasErrors('username');
        }

        $this->from('/admin/entrar')
            ->post('/admin/entrar', ['username' => 'platform-owner', 'password' => 'test-only-password'])
            ->assertSessionHasErrors('username');
    }

    public function test_platform_admin_can_create_update_and_delete_unused_plans(): void
    {
        $session = $this->platformAdminSession();

        $this->withSession($session)
            ->post('/admin/planos', [
                'name' => 'Plano Essencial',
                'description' => 'Plano para começar',
                'price' => '49.90',
                'max_users' => '4',
                'is_active' => true,
                'features' => ['dashboard', 'pdv'],
            ])
            ->assertRedirect();

        $plan = Plan::where('name', 'Plano Essencial')->firstOrFail();
        $this->assertDatabaseHas('platform_admin_audits', ['action' => 'plan.created']);

        $this->withSession($session)
            ->put('/admin/planos/'.$plan->id, [
                'name' => 'Plano Essencial Plus',
                'description' => 'Plano atualizado',
                'price' => '59.90',
                'max_users' => '6',
                'is_active' => true,
                'features' => ['dashboard', 'pdv', 'inventory'],
            ])
            ->assertRedirect();

        $this->assertSame('Plano Essencial Plus', $plan->fresh()->name);

        $this->withSession($session)
            ->delete('/admin/planos/'.$plan->id)
            ->assertRedirect();

        $this->assertDatabaseMissing('plans', ['id' => $plan->id]);
        $this->assertDatabaseHas('platform_admin_audits', ['action' => 'plan.deleted']);
    }

    public function test_platform_admin_can_start_and_end_audited_impersonation(): void
    {
        [, $user] = $this->createStoreAndUser();
        $session = $this->platformAdminSession();

        $this->withSession($session)
            ->post('/admin/usuarios/'.$user->id.'/acessar')
            ->assertRedirect('/dashboard');

        $this->assertAuthenticatedAs($user);
        $this->assertDatabaseHas('platform_admin_audits', ['action' => 'impersonation.started', 'user_id' => $user->id]);
        $this->assertDatabaseHas('login_logs', ['user_id' => $user->id]);

        $this->post('/admin/encerrar-acesso-assistido')->assertRedirect('/admin');
        $this->assertGuest();
        $this->assertDatabaseHas('platform_admin_audits', ['action' => 'impersonation.ended', 'user_id' => $user->id]);
    }

    public function test_writes_during_impersonation_are_audited(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        $this->withSession($this->platformAdminSession())
            ->post('/admin/usuarios/'.$user->id.'/acessar')
            ->assertRedirect('/dashboard');

        $this->post('/logout')->assertRedirect('/admin');

        $this->assertDatabaseHas('platform_admin_audits', [
            'action' => 'impersonation.action',
            'store_id' => $store->id,
            'user_id' => $user->id,
        ]);
    }

    private function platformAdminSession(): array
    {
        return [
            'platform_admin.authenticated' => true,
            'platform_admin.username' => 'platform-owner',
        ];
    }

    /** @return array{Store, User} */
    private function createStoreAndUser(array $storeOverrides = []): array
    {
        $suffix = random_int(100000, 999999);
        $plan = Plan::create([
            'name' => 'Plano Teste '.$suffix,
            'slug' => 'plano-teste-'.$suffix,
            'price' => 39.90,
            'features' => ['dashboard', 'pdv'],
            'is_active' => true,
        ]);
        $store = Store::create(array_merge([
            'plan_id' => $plan->id,
            'document_type' => 'cnpj',
            'document_number' => '12345678'.$suffix,
            'legal_name' => 'Loja Teste '.$suffix,
            'trade_name' => 'Teste '.$suffix,
            'is_active' => true,
        ], $storeOverrides));
        $user = User::create([
            'store_id' => $store->id,
            'name' => 'Usuário Teste',
            'login' => 'usuario_teste_'.$suffix,
            'email' => 'teste'.$suffix.'@example.com',
            'password' => Hash::make('secret123'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        return [$store, $user];
    }
}
