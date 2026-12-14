<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PrinterSettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_with_store_settings_permission_can_open_printer_settings(): void
    {
        $user = $this->createUserWithPermissions(['settings.store']);

        $this->actingAs($user)
            ->get('/configuracoes/impressoras')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Settings/Printers'));
    }

    public function test_user_without_store_settings_permission_cannot_manage_printers(): void
    {
        $user = $this->createUserWithPermissions(['dashboard']);

        $this->actingAs($user);

        $this->get('/configuracoes/impressoras')->assertForbidden();
        $this->post('/configuracoes/impressoras', [
            'paper_width' => '80mm',
        ])->assertForbidden();
    }

    public function test_user_can_save_printer_assignments_for_their_store(): void
    {
        $user = $this->createUserWithPermissions(['settings.store']);

        $this->actingAs($user)
            ->from('/configuracoes/impressoras')
            ->post('/configuracoes/impressoras', [
                'pdv_printer' => 'EPSON TM-T20X',
                'delivery_printer' => 'Bematech MP-4200 TH',
                'kitchen_printer' => 'ELGIN i9',
                'paper_width' => '58mm',
            ])
            ->assertRedirect('/configuracoes/impressoras')
            ->assertSessionHas('success');

        $this->assertDatabaseHas('store_printer_configs', [
            'store_id' => $user->store_id,
            'pdv_printer' => 'EPSON TM-T20X',
            'delivery_printer' => 'Bematech MP-4200 TH',
            'kitchen_printer' => 'ELGIN i9',
            'paper_width' => '58mm',
        ]);
    }

    public function test_invalid_paper_width_is_rejected_without_saving_printers(): void
    {
        $user = $this->createUserWithPermissions(['settings.store']);

        $this->actingAs($user)
            ->from('/configuracoes/impressoras')
            ->post('/configuracoes/impressoras', [
                'pdv_printer' => 'EPSON TM-T20X',
                'paper_width' => '100mm',
            ])
            ->assertSessionHasErrors('paper_width');

        $this->assertDatabaseMissing('store_printer_configs', [
            'store_id' => $user->store_id,
        ]);
    }

    /** @param list<string> $permissions */
    private function createUserWithPermissions(array $permissions): User
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Impressoras Teste Ltda',
            'trade_name' => 'Loja Impressoras Teste',
        ]);

        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Perfil de Teste',
            'slug' => 'perfil-impressoras-'.uniqid(),
            'permissions' => $permissions,
            'is_admin' => false,
        ]);

        return User::factory()->create([
            'store_id' => $store->id,
            'login' => 'printer-user-'.uniqid(),
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }
}
