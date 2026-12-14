<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Store;
use App\Models\StoreFiscalConfig;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReceiptPrintingTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_fiscal_and_etv_choices_return_thermal_pdfs(): void
    {
        $store = Store::create([
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Exemplo Ltda.',
            'trade_name' => 'Loja Exemplo',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);
        $order = $this->createOrder($store, $user);

        $this->actingAs($user)
            ->get("/orders/{$order->id}/pdf?type=cupom_nao_fiscal")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');

        $this->actingAs($user)
            ->get("/orders/{$order->id}/pdf?type=etv")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
    }

    public function test_order_receipt_is_not_available_to_another_store(): void
    {
        $store = Store::create([
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Exemplo Ltda.',
        ]);
        $otherStore = Store::create([
            'document_number' => '98765432000188',
            'legal_name' => 'Outra Loja Ltda.',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);
        $otherUser = User::factory()->create(['store_id' => $otherStore->id]);
        $order = $this->createOrder($otherStore, $otherUser);

        $this->actingAs($user)
            ->get("/orders/{$order->id}/pdf?type=etv")
            ->assertNotFound();
    }

    public function test_generic_order_pdf_rejects_fiscal_document_types(): void
    {
        $store = Store::create([
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Exemplo Ltda.',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);
        $order = $this->createOrder($store, $user);

        $this->actingAs($user)
            ->get("/orders/{$order->id}/pdf?type=cupom_fiscal")
            ->assertSessionHasErrors('type');
    }

    public function test_inertia_nfc_e_request_redirects_with_a_clear_error_when_no_certificate_is_configured(): void
    {
        $store = Store::create([
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Exemplo Ltda.',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);
        $order = $this->createOrder($store, $user);
        StoreFiscalConfig::create(['store_id' => $store->id]);

        $this->actingAs($user)
            ->from('/pdv')
            ->withHeaders(['X-Inertia' => 'true'])
            ->post("/pdv/orders/{$order->id}/nfe/emitir", [
                'receipt_type' => 'cupom_fiscal',
            ])
            ->assertRedirect('/pdv')
            ->assertSessionHas('error', 'O certificado A1 não consta salvo nas configurações fiscais. Reenvie o arquivo e clique em Salvar Configuração Fiscal.');
    }

    private function createOrder(Store $store, User $user): Order
    {
        return Order::create([
            'store_id' => $store->id,
            'code' => 'PED-'.$store->id,
            'user_id' => $user->id,
            'channel' => 'pdv',
            'status' => 'completed',
            'payment_method' => 'dinheiro',
            'subtotal' => 25,
            'total' => 25,
        ]);
    }
}
