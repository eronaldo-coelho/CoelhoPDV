<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Store;
use App\Models\StorePrinterConfig;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class KitchenAutoPrintTest extends TestCase
{
    use RefreshDatabase;

    public function test_kitchen_auto_print_setting_is_saved_for_the_current_store(): void
    {
        $user = $this->createStoreUser(['cozinha'], '11111111000111');

        $response = $this->actingAs($user)
            ->from('/cozinha')
            ->patch('/cozinha/auto-impressao', ['enabled' => true]);

        $response->assertRedirect('/cozinha');
        $response->assertSessionHas('success', 'Auto-impressão da cozinha atualizada.');
        $this->assertDatabaseHas('store_printer_configs', [
            'store_id' => $user->store_id,
            'auto_print' => true,
        ]);
    }

    public function test_kitchen_auto_print_setting_does_not_change_another_store(): void
    {
        $user = $this->createStoreUser(['cozinha'], '22222222000122');
        $otherStore = $this->createStore('33333333000133');
        StorePrinterConfig::create([
            'store_id' => $otherStore->id,
            'auto_print' => true,
        ]);

        $response = $this->actingAs($user)
            ->from('/cozinha')
            ->patch('/cozinha/auto-impressao', ['enabled' => false]);

        $response->assertRedirect('/cozinha');
        $this->assertDatabaseHas('store_printer_configs', [
            'store_id' => $user->store_id,
            'auto_print' => false,
        ]);
        $this->assertDatabaseHas('store_printer_configs', [
            'store_id' => $otherStore->id,
            'auto_print' => true,
        ]);
    }

    public function test_user_without_kitchen_permission_cannot_change_auto_print(): void
    {
        $user = $this->createStoreUser(['settings.store'], '44444444000144');

        $this->actingAs($user)
            ->patch('/cozinha/auto-impressao', ['enabled' => true])
            ->assertForbidden();

        $this->assertDatabaseMissing('store_printer_configs', [
            'store_id' => $user->store_id,
        ]);
    }

    public function test_saving_printer_configuration_does_not_change_kitchen_auto_print(): void
    {
        $user = $this->createStoreUser(['settings.store'], '55555555000155');
        StorePrinterConfig::create([
            'store_id' => $user->store_id,
            'auto_print' => true,
        ]);

        $response = $this->actingAs($user)
            ->from('/configuracoes/impressoras')
            ->post('/configuracoes/impressoras', [
                'pdv_printer' => 'PDV',
                'delivery_printer' => 'Delivery',
                'kitchen_printer' => 'Cozinha',
                'paper_width' => '80mm',
            ]);

        $response->assertRedirect('/configuracoes/impressoras');
        $this->assertDatabaseHas('store_printer_configs', [
            'store_id' => $user->store_id,
            'auto_print' => true,
            'kitchen_printer' => 'Cozinha',
        ]);
    }

    private function createStoreUser(array $permissions, string $documentNumber): User
    {
        $store = $this->createStore($documentNumber);
        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Perfil de teste',
            'slug' => 'perfil-teste-'.uniqid(),
            'permissions' => $permissions,
            'is_admin' => false,
        ]);

        return User::factory()->create([
            'store_id' => $store->id,
            'login' => 'teste-'.uniqid(),
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }

    private function createStore(string $documentNumber): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => $documentNumber,
            'legal_name' => 'Loja Teste Ltda',
            'trade_name' => 'Loja Teste',
        ]);
    }
}
