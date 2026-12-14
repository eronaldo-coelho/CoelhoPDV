<?php

namespace Tests\Feature;

use App\Models\KitchenTicket;
use App\Models\KitchenTicketItem;
use App\Models\PaymentTransaction;
use App\Models\Plan;
use App\Models\Product;
use App\Models\RestaurantTable;
use App\Models\Role;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Models\TableSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Testing\Fluent\AssertableJson;
use Tests\TestCase;

class MercadoPagoPointTest extends TestCase
{
    use RefreshDatabase;

    public function test_terminal_list_only_contains_active_integrated_terminals(): void
    {
        [$user, $store] = $this->createStoreUser(['settings.payments']);
        $this->connectMercadoPago($store, ['pdv' => '', 'delivery' => '', 'salao' => '']);
        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/terminals/v1/list' => Http::response([
                'terminals' => [
                    ['id' => 'terminal-active', 'name' => 'Point Smart Salão', 'status' => 'active', 'operating_mode' => 'PDV'],
                    ['id' => 'terminal-standalone', 'name' => 'Point Avulsa', 'status' => 'active', 'operating_mode' => 'STANDALONE'],
                    ['id' => 'terminal-inactive', 'name' => 'Point Inativa', 'status' => 'inactive', 'operating_mode' => 'PDV'],
                ],
            ]),
        ]);

        $this->actingAs($user)
            ->getJson('/configuracoes/pagamentos/terminais')
            ->assertOk()
            ->assertJson(fn (AssertableJson $json) => $json
                ->has('terminals', 2)
                ->where('terminals.0.id', 'terminal-active')
                ->where('terminals.0.name', 'Point Smart Salão')
                ->where('terminals.1.id', 'terminal-standalone'));
    }

    public function test_delivery_order_is_sent_to_the_assigned_point_terminal_and_settled_from_verified_status(): void
    {
        [$user, $store] = $this->createStoreUser(['delivery']);
        $this->connectMercadoPago($store, ['pdv' => '', 'delivery' => 'terminal-delivery', 'salao' => '']);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Pizza Point',
            'price' => 12.50,
            'track_stock' => false,
            'is_active' => true,
        ]);
        $pointReference = null;
        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/terminals/v1/list' => Http::response([
                'terminals' => [['id' => 'terminal-delivery', 'status' => 'active', 'operating_mode' => 'PDV']],
            ]),
            'api.mercadopago.com/v1/orders' => function (ClientRequest $request) use (&$pointReference) {
                $pointReference = $request['external_reference'];

                return Http::response(['id' => 'mp-point-order-1', 'status' => 'created'], 201);
            },
            'api.mercadopago.com/v1/orders/*' => function () use (&$pointReference) {
                return Http::response([
                    'id' => 'mp-point-order-1',
                    'external_reference' => $pointReference,
                    'status' => 'processed',
                    'total_amount' => '12.50',
                    'total_paid_amount' => '12.50',
                ]);
            },
        ]);

        $response = $this->actingAs($user)->postJson('/delivery/orders/point-payment', [
            'delivery_address' => 'Rua da Loja, 10',
            'delivery_fee' => 0,
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertOk()
            ->assertJsonPath('order_code', '#CP-1001')
            ->assertJsonPath('status', 'PENDING');

        $transactionId = $response->json('transaction_id');
        $transaction = PaymentTransaction::findOrFail($transactionId);
        $this->assertSame('POINT', $transaction->billing_type);
        $this->assertSame('mp-point-order-1', $transaction->external_payment_id);
        $this->assertDatabaseHas('orders', [
            'id' => $transaction->order_id,
            'channel' => 'delivery',
            'status' => 'pending',
            'payment_method' => 'mercadopago_point',
        ]);

        Http::assertSent(fn (ClientRequest $request): bool => $request->method() === 'POST'
            && $request->url() === 'https://api.mercadopago.com/v1/orders'
            && $request['type'] === 'point'
            && $request['config']['point']['terminal_id'] === 'terminal-delivery'
            && $request['transactions']['payments'][0]['amount'] === '12.50'
            && $request->hasHeader('X-Idempotency-Key'));

        $this->getJson("/mercadopago/point/{$transactionId}/status")
            ->assertOk()
            ->assertJsonPath('status', 'PAID');

        $this->assertDatabaseHas('payment_transactions', ['id' => $transactionId, 'status' => 'PAID']);
        $this->assertDatabaseHas('orders', ['id' => $transaction->order_id, 'amount_paid' => 12.50]);
    }

    public function test_payment_settings_reject_a_terminal_that_is_not_owned_by_the_connected_account(): void
    {
        [$user, $store] = $this->createStoreUser(['settings.payments']);
        $this->connectMercadoPago($store, ['pdv' => '', 'delivery' => '', 'salao' => '']);
        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/terminals/v1/list' => Http::response([
                'terminals' => [['id' => 'owned-terminal', 'status' => 'active', 'operating_mode' => 'PDV']],
            ]),
        ]);

        $this->actingAs($user)->postJson('/configuracoes/pagamentos', [
            'pix_enabled' => true,
            'debit_enabled' => false,
            'credit_enabled' => false,
            'cash_enabled' => true,
            'digital_menu_auto_charge' => false,
            'credit_min_amount' => 5,
            'credit_max_installments' => 1,
            'credit_interest_percent' => 0,
            'point_terminal_assignments' => ['pdv' => 'foreign-terminal', 'delivery' => '', 'salao' => ''],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('point_terminal_assignments');

        $this->assertDatabaseHas('store_payment_configs', [
            'store_id' => $store->id,
            'provider' => 'mercadopago',
        ]);
        $this->assertSame(
            ['pdv' => '', 'delivery' => '', 'salao' => ''],
            StorePaymentConfig::where('store_id', $store->id)->firstOrFail()->point_terminal_assignments,
        );
    }

    public function test_saving_terminal_assignment_enables_point_integrated_mode(): void
    {
        [$user, $store] = $this->createStoreUser(['settings.payments']);
        $this->connectMercadoPago($store, ['pdv' => '', 'delivery' => '', 'salao' => '']);
        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/terminals/v1/list' => Http::response([
                'terminals' => [['id' => 'terminal-owned', 'status' => 'active', 'operating_mode' => 'STANDALONE']],
            ]),
            'api.mercadopago.com/terminals/v1/setup' => Http::response(['terminals' => []]),
        ]);

        $this->actingAs($user)->postJson('/configuracoes/pagamentos', [
            'pix_enabled' => true,
            'debit_enabled' => false,
            'credit_enabled' => false,
            'cash_enabled' => true,
            'digital_menu_auto_charge' => false,
            'credit_min_amount' => 5,
            'credit_max_installments' => 1,
            'credit_interest_percent' => 0,
            'point_terminal_assignments' => ['pdv' => 'terminal-owned', 'delivery' => '', 'salao' => ''],
        ])->assertOk();

        $this->assertSame(
            ['pdv' => 'terminal-owned', 'delivery' => null, 'salao' => null],
            StorePaymentConfig::where('store_id', $store->id)->firstOrFail()->point_terminal_assignments,
        );
        Http::assertSent(fn (ClientRequest $request): bool => $request->method() === 'PATCH'
            && $request->url() === 'https://api.mercadopago.com/terminals/v1/setup'
            && $request['terminals'][0]['id'] === 'terminal-owned'
            && $request['terminals'][0]['operating_mode'] === 'PDV');
    }

    public function test_table_payment_closes_the_session_after_the_point_order_is_confirmed(): void
    {
        [$user, $store] = $this->createStoreUser(['salao']);
        $this->connectMercadoPago($store, ['pdv' => '', 'delivery' => '', 'salao' => 'terminal-salon']);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Prato do salão',
            'price' => 12.50,
            'track_stock' => false,
            'is_active' => true,
        ]);
        $table = RestaurantTable::create([
            'store_id' => $store->id,
            'name' => 'Mesa Point',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $store->id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'billing_mode' => TableSession::BILLING_SINGLE,
            'opened_at' => now(),
        ]);
        $ticket = KitchenTicket::create([
            'store_id' => $store->id,
            'table_session_id' => $session->id,
            'sequence' => 1,
            'status' => KitchenTicket::STATUS_SERVED,
            'submitted_at' => now(),
            'served_at' => now(),
        ]);
        KitchenTicketItem::create([
            'kitchen_ticket_id' => $ticket->id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 1,
            'unit_price' => 12.50,
            'total_price' => 12.50,
        ]);
        $pointReference = null;
        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/terminals/v1/list' => Http::response([
                'terminals' => [['id' => 'terminal-salon', 'status' => 'active', 'operating_mode' => 'PDV']],
            ]),
            'api.mercadopago.com/v1/orders' => function (ClientRequest $request) use (&$pointReference) {
                $pointReference = $request['external_reference'];

                return Http::response(['id' => 'mp-point-table-1', 'status' => 'created'], 201);
            },
            'api.mercadopago.com/v1/orders/*' => function () use (&$pointReference) {
                return Http::response([
                    'id' => 'mp-point-table-1',
                    'external_reference' => $pointReference,
                    'status' => 'processed',
                    'total_amount' => '14.50',
                    'total_paid_amount' => '14.50',
                ]);
            },
        ]);

        $this->actingAs($user)->postJson("/mesas/sessoes/{$session->id}/point-payment", [
            'discount' => 0,
            'tip' => 2,
        ])->assertOk()->assertJsonPath('amount', 14.5);

        $transaction = PaymentTransaction::where('channel', 'salao')->firstOrFail();
        $this->getJson("/mercadopago/point/{$transaction->id}/status")
            ->assertOk()
            ->assertJsonPath('status', 'PAID');

        $this->assertDatabaseHas('table_payments', [
            'table_session_id' => $session->id,
            'method' => 'mercadopago_point',
            'amount' => 14.50,
        ]);
        $this->assertDatabaseHas('table_sessions', [
            'id' => $session->id,
            'status' => TableSession::STATUS_CLOSED,
        ]);
    }

    /** @param array<string, string> $assignments */
    private function connectMercadoPago(Store $store, array $assignments): void
    {
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'test-access-token',
            'mp_refresh_token' => 'test-refresh-token',
            'mp_token_expires_at' => now()->addMonths(3),
            'point_terminal_assignments' => $assignments,
            'is_active' => true,
        ]);
    }

    /** @param array<int, string> $permissions @return array{0: User, 1: Store} */
    private function createStoreUser(array $permissions): array
    {
        $suffix = Str::lower(Str::random(8));
        $plan = Plan::create([
            'name' => 'Plano Point',
            'slug' => 'plano-point-'.$suffix,
            'description' => 'Plano para teste de pagamentos Point',
            'price' => 99.90,
            'features' => array_values(array_unique([...$permissions, 'pdv', 'delivery', 'salao'])),
            'max_users' => 10,
            'is_active' => true,
        ]);
        $store = Store::create([
            'plan_id' => $plan->id,
            'document_type' => 'cnpj',
            'document_number' => '12'.str_pad((string) random_int(0, 999999999999), 12, '0', STR_PAD_LEFT),
            'legal_name' => 'Loja Point Teste Ltda',
            'trade_name' => 'Loja Point Teste',
        ]);
        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Operador Point',
            'slug' => 'operador-point-'.$suffix,
            'permissions' => $permissions,
            'is_admin' => false,
        ]);
        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'operador-point-'.$suffix,
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        return [$user, $store];
    }
}
