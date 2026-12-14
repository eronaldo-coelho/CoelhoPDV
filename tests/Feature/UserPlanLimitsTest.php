<?php

namespace Tests\Feature;

use App\Models\Plan;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UserPlanLimitsTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_creation_succeeds_below_the_plan_limit(): void
    {
        $context = $this->createStoreWithPlan(2);

        $this->actingAs($context['admin'])
            ->from('/configuracoes/usuarios')
            ->post('/configuracoes/usuarios', [
                'name' => 'Novo operador',
                'login' => 'novo-operador',
                'password' => '123456',
                'role_id' => $context['role']->id,
                'is_active' => true,
            ])
            ->assertRedirect('/configuracoes/usuarios')
            ->assertSessionHas('success', 'Usuário criado com sucesso.');

        $this->assertDatabaseHas('users', [
            'store_id' => $context['store']->id,
            'login' => 'novo-operador',
        ]);
        $this->assertSame(2, $context['store']->users()->count());
    }

    public function test_user_creation_is_rejected_at_the_plan_limit(): void
    {
        $context = $this->createStoreWithPlan(1);

        $this->actingAs($context['admin'])
            ->from('/configuracoes/usuarios')
            ->post('/configuracoes/usuarios', [
                'name' => 'Operador extra',
                'login' => 'operador-extra',
                'password' => '123456',
                'role_id' => $context['role']->id,
                'is_active' => true,
            ])
            ->assertRedirect('/configuracoes/usuarios')
            ->assertSessionHas('error', 'Seu plano atual permite no máximo 1 usuário.');

        $this->assertDatabaseMissing('users', ['login' => 'operador-extra']);
        $this->assertSame(1, $context['store']->users()->count());
    }

    public function test_unlimited_plan_allows_more_users(): void
    {
        $context = $this->createStoreWithPlan(null);

        $this->actingAs($context['admin'])
            ->from('/configuracoes/usuarios')
            ->post('/configuracoes/usuarios', [
                'name' => 'Operador adicional',
                'login' => 'operador-ilimitado',
                'password' => '123456',
                'role_id' => $context['role']->id,
                'is_active' => true,
            ])
            ->assertRedirect('/configuracoes/usuarios')
            ->assertSessionHas('success');

        $this->assertDatabaseHas('users', [
            'store_id' => $context['store']->id,
            'login' => 'operador-ilimitado',
        ]);
    }

    public function test_plan_change_is_rejected_when_existing_users_exceed_the_new_limit(): void
    {
        $context = $this->createStoreWithPlan(10);
        User::factory()->create([
            'store_id' => $context['store']->id,
            'login' => 'existing-operator',
            'role' => 'operator',
        ]);
        $restrictedPlan = Plan::create([
            'name' => 'Plano menor',
            'slug' => 'plano-menor',
            'description' => 'Plano limitado para teste',
            'price' => 10,
            'features' => Permissions::keys(),
            'max_users' => 1,
            'is_active' => true,
        ]);

        $this->actingAs($context['admin'])
            ->from('/configuracoes/planos')
            ->post('/configuracoes/planos/selecionar', ['plan_id' => $restrictedPlan->id])
            ->assertRedirect('/configuracoes/planos')
            ->assertSessionHas('error', 'Este plano permite até 1 usuário, mas sua loja já possui 2. Remova usuários antes de selecionar este plano.');

        $this->assertDatabaseHas('stores', [
            'id' => $context['store']->id,
            'plan_id' => $context['plan']->id,
        ]);
    }

    /** @return array{store: Store, plan: Plan, role: Role, admin: User} */
    private function createStoreWithPlan(?int $maxUsers): array
    {
        $plan = Plan::create([
            'name' => 'Plano de teste',
            'slug' => 'plano-teste-'.uniqid(),
            'description' => 'Plano de teste de limite',
            'price' => 10,
            'features' => Permissions::keys(),
            'max_users' => $maxUsers,
            'is_active' => true,
        ]);
        $store = Store::create([
            'plan_id' => $plan->id,
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja limite de usuários Ltda',
            'trade_name' => 'Loja limite de usuários',
        ]);
        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Operador',
            'slug' => 'operador',
            'permissions' => [],
            'is_admin' => false,
        ]);
        $admin = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'admin-'.uniqid(),
            'role' => 'admin',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        return compact('store', 'plan', 'role', 'admin');
    }
}
