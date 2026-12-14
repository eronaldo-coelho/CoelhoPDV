<?php

namespace Tests\Feature;

use App\Models\KitchenTicket;
use App\Models\KitchenTicketItem;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Plan;
use App\Models\Product;
use App\Models\RestaurantTable;
use App\Models\Role;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Models\TablePayment;
use App\Models\TableSession;
use App\Models\User;
use App\Services\Payments\MercadoPagoPixAdapter;
use App\Services\Payments\PaymentOrchestrator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Sanctum\Sanctum;
use Mockery;
use Tests\TestCase;

class WaiterDashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_waiter_page_works_without_salon_permission(): void
    {
        [$user] = $this->createStoreUser(['garcom']);
        $this->actingAs($user);

        $this->get('/garcom')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Waiter/Index')->has('tickets', 0));

        $this->get('/mesas')->assertForbidden();
    }

    public function test_waiter_api_lists_ready_unassigned_and_recently_delivered_owned_tickets(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        [$otherWaiter] = $this->createStoreUser(['garcom'], $store);
        $readyUnassigned = $this->createTicket($store, null, KitchenTicket::STATUS_READY);
        $servedOwned = $this->createTicket($store, $waiter, KitchenTicket::STATUS_SERVED);
        $this->createTicket($store, $otherWaiter, KitchenTicket::STATUS_READY);
        $this->createTicket($store, $waiter, KitchenTicket::STATUS_PREPARING);
        [, $otherStore] = $this->createStoreUser(['garcom']);
        $otherStoreTicket = $this->createTicket($otherStore, null, KitchenTicket::STATUS_READY);
        Sanctum::actingAs($waiter, ['garcom']);

        $this->getJson('/api/garcom/pedidos?status=all')
            ->assertOk()
            ->assertJsonCount(2, 'pedidos')
            ->assertJsonFragment(['id' => $readyUnassigned->id])
            ->assertJsonFragment(['id' => $servedOwned->id])
            ->assertJsonMissing(['id' => $otherStoreTicket->id]);
    }

    public function test_delivered_list_contains_only_todays_tickets_from_the_waiters_active_tables(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        [$otherWaiter] = $this->createStoreUser(['garcom'], $store);
        $deliveredToday = $this->createTicket($store, $waiter, KitchenTicket::STATUS_SERVED);
        $deliveredYesterday = $this->createTicket($store, $waiter, KitchenTicket::STATUS_SERVED);
        $closedSessionTicket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_SERVED);
        $otherWaiterTicket = $this->createTicket($store, $otherWaiter, KitchenTicket::STATUS_SERVED);
        KitchenTicket::whereKey($deliveredYesterday->id)->update(['served_at' => now()->subDay()]);
        TableSession::whereKey($closedSessionTicket->table_session_id)->update(['status' => TableSession::STATUS_CLOSED]);
        Sanctum::actingAs($waiter, ['garcom']);

        $this->getJson('/api/garcom/pedidos?status=served')
            ->assertOk()
            ->assertJsonCount(1, 'pedidos')
            ->assertJsonFragment(['id' => $deliveredToday->id])
            ->assertJsonMissing(['id' => $deliveredYesterday->id])
            ->assertJsonMissing(['id' => $closedSessionTicket->id])
            ->assertJsonMissing(['id' => $otherWaiterTicket->id]);
    }

    public function test_administrator_can_filter_all_waiter_tickets_and_view_each_waiters_tips(): void
    {
        [$admin, $store] = $this->createStoreUser(['garcom']);
        Role::whereKey($admin->role_id)->update(['is_admin' => true]);
        $admin->refresh();
        [$waiter] = $this->createStoreUser(['garcom'], $store);
        $waiter->update(['name' => 'Ana Garçom']);
        $waiterTicket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_READY);
        $waiterTableId = TableSession::findOrFail($waiterTicket->table_session_id)->restaurant_table_id;
        $this->createTicket($store, $admin, KitchenTicket::STATUS_READY);
        TablePayment::create([
            'store_id' => $store->id,
            'table_session_id' => $waiterTicket->table_session_id,
            'user_id' => $waiter->id,
            'amount' => 12.50,
            'method' => 'dinheiro',
            'notes' => 'Gorjeta ao garçom',
            'paid_at' => now(),
        ]);
        TablePayment::create([
            'store_id' => $store->id,
            'table_session_id' => $waiterTicket->table_session_id,
            'user_id' => $waiter->id,
            'amount' => 5.00,
            'method' => 'dinheiro',
            'notes' => 'Gorjeta ao garçom',
            'paid_at' => now()->subDay(),
        ]);
        Sanctum::actingAs($admin, ['garcom']);

        $this->get('/garcom?date='.now()->toDateString().'&waiter_id='.$waiter->id.'&table_id='.$waiterTableId)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Waiter/Index')
                ->where('isAdmin', true)
                ->where('filters.waiter_id', $waiter->id)
                ->where('filters.table_id', $waiterTableId)
                ->has('tickets', 1)
                ->where('tickets.0.id', $waiterTicket->id)
                ->where('tipsToday', 12.5)
                ->has('waiters', 2)
                ->where('waiters.0.id', $waiter->id)
                ->where('waiters.0.tips', 12.5));

        $this->getJson('/api/garcom/pedidos?status=ready&date='.now()->toDateString().'&waiter_id='.$waiter->id)
            ->assertOk()
            ->assertJsonCount(1, 'pedidos')
            ->assertJsonPath('pedidos.0.id', $waiterTicket->id)
            ->assertJsonPath('gorjeta_hoje', 12.5)
            ->assertJsonPath('gorjetas_por_garcom.0.id', $waiter->id)
            ->assertJsonPath('gorjetas_por_garcom.0.tips', 12.5);
    }

    public function test_administrator_can_deliver_another_waiters_ticket_without_reassigning_the_table(): void
    {
        [$admin, $store] = $this->createStoreUser(['garcom']);
        Role::whereKey($admin->role_id)->update(['is_admin' => true]);
        $admin->refresh();
        [$waiter] = $this->createStoreUser(['garcom'], $store);
        $ticket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_READY);
        Sanctum::actingAs($admin, ['garcom']);

        $this->patchJson("/api/garcom/pedidos/{$ticket->id}/entregar")
            ->assertOk()
            ->assertJsonPath('pedido.status', KitchenTicket::STATUS_SERVED);

        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'waiter_user_id' => $waiter->id,
        ]);
    }

    public function test_waiter_can_deliver_ready_ticket_and_claim_an_unassigned_session(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        $ticket = $this->createTicket($store, null, KitchenTicket::STATUS_READY);
        Sanctum::actingAs($waiter, ['garcom']);

        $this->patchJson("/api/garcom/pedidos/{$ticket->id}/entregar")
            ->assertOk()
            ->assertJsonPath('pedido.status', KitchenTicket::STATUS_SERVED);

        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'waiter_user_id' => $waiter->id,
        ]);
        $this->assertDatabaseHas('kitchen_tickets', [
            'id' => $ticket->id,
            'status' => KitchenTicket::STATUS_SERVED,
        ]);
        $this->assertNotNull(KitchenTicketItem::query()->where('kitchen_ticket_id', $ticket->id)->value('served_at'));
    }

    public function test_waiter_cannot_deliver_a_ticket_before_the_kitchen_marks_it_ready(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        $ticket = $this->createTicket($store, null, KitchenTicket::STATUS_PREPARING);
        Sanctum::actingAs($waiter, ['garcom']);

        $this->patchJson("/api/garcom/pedidos/{$ticket->id}/entregar")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('ticket');

        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'waiter_user_id' => null,
        ]);
        $this->assertDatabaseHas('kitchen_tickets', [
            'id' => $ticket->id,
            'status' => KitchenTicket::STATUS_PREPARING,
        ]);
    }

    public function test_waiter_api_requires_authentication_and_its_own_permission(): void
    {
        $this->getJson('/api/garcom/pedidos')->assertUnauthorized();

        [$user] = $this->createStoreUser(['salao']);
        Sanctum::actingAs($user, ['salao']);

        $this->getJson('/api/garcom/pedidos')->assertForbidden();
    }

    public function test_submitting_an_additional_table_order_claims_an_unassigned_session(): void
    {
        [$user, $store] = $this->createStoreUser(['salao']);
        $ticket = $this->createTicket($store, null, KitchenTicket::STATUS_SERVED);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Novo pedido',
            'price' => 8.00,
            'track_stock' => false,
            'is_active' => true,
        ]);
        Sanctum::actingAs($user, ['salao']);

        $this->postJson("/api/mesas/sessoes/{$ticket->table_session_id}/tickets", [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertCreated();

        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'waiter_user_id' => $user->id,
        ]);
    }

    public function test_salon_manager_can_assign_a_waiter_or_leave_a_table_unassigned(): void
    {
        [$manager, $store] = $this->createStoreUser(['salao']);
        [$waiter] = $this->createStoreUser(['garcom'], $store);
        $assignedTable = RestaurantTable::create([
            'store_id' => $store->id,
            'name' => 'Mesa atribuída',
            'seats' => 4,
            'status' => 'active',
        ]);
        $unassignedTable = RestaurantTable::create([
            'store_id' => $store->id,
            'name' => 'Mesa sem garçom',
            'seats' => 4,
            'status' => 'active',
        ]);
        $this->actingAs($manager);

        $this->post('/mesas/sessoes', [
            'restaurant_table_id' => $assignedTable->id,
            'party_size' => 2,
            'waiter_user_id' => $waiter->id,
        ])->assertRedirect(route('tables.index'));
        $this->post('/mesas/sessoes', [
            'restaurant_table_id' => $unassignedTable->id,
            'party_size' => 2,
            'waiter_unassigned' => true,
        ])->assertRedirect(route('tables.index'));

        $this->assertDatabaseHas('table_sessions', [
            'restaurant_table_id' => $assignedTable->id,
            'waiter_user_id' => $waiter->id,
        ]);
        $this->assertDatabaseHas('table_sessions', [
            'restaurant_table_id' => $unassignedTable->id,
            'waiter_user_id' => null,
        ]);
    }

    public function test_unassigned_table_pix_returns_qr_and_reuses_pending_charge(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        $ticket = $this->createTicket($store, null, KitchenTicket::STATUS_READY, 18.50);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'asaas',
            'is_active' => true,
        ]);
        Sanctum::actingAs($waiter, ['garcom']);

        $orchestrator = Mockery::mock(PaymentOrchestrator::class);
        $orchestrator->shouldReceive('createPixTransaction')
            ->once()
            ->withArgs(fn (Order $order, Store $chargeStore, string $channel): bool => $chargeStore->id === $store->id
                && $channel === 'salao'
                && $order->table_session_id === $ticket->table_session_id
                && (float) $order->total === 18.5)
            ->andReturnUsing(function (Order $order, Store $chargeStore, string $channel): PaymentTransaction {
                return PaymentTransaction::create([
                    'store_id' => $chargeStore->id,
                    'order_id' => $order->id,
                    'channel' => $channel,
                    'provider' => 'asaas',
                    'billing_type' => 'PIX',
                    'asaas_payment_id' => 'pix-table-'.$order->id,
                    'external_payment_id' => 'pix-table-'.$order->id,
                    'amount' => $order->total,
                    'status' => 'PENDING',
                    'pix_qr_code_base64' => 'cXJjb2Rl',
                    'pix_copy_paste' => '000201-table-pix',
                ]);
            });
        $this->app->instance(PaymentOrchestrator::class, $orchestrator);

        $url = "/api/garcom/sessoes/{$ticket->table_session_id}/pix";
        $this->postJson($url)
            ->assertOk()
            ->assertJsonPath('status', 'PENDING')
            ->assertJsonPath('amount', 18.5)
            ->assertJsonPath('qr_code_base64', 'cXJjb2Rl')
            ->assertJsonPath('copy_paste', '000201-table-pix');

        $transaction = PaymentTransaction::firstOrFail();
        $this->postJson($url)->assertOk()->assertJsonPath('transaction_id', $transaction->id);
        $this->getJson("/api/garcom/pix/{$transaction->id}/status")
            ->assertOk()
            ->assertJsonPath('status', 'PENDING')
            ->assertJsonPath('session_id', $ticket->table_session_id);

        $this->assertDatabaseCount('orders', 1);
        $this->assertDatabaseCount('payment_transactions', 1);
        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'waiter_user_id' => $waiter->id,
            'status' => TableSession::STATUS_OPEN,
        ]);
    }

    public function test_asaas_confirmation_records_table_payment_and_closes_session_once(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        $ticket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_SERVED, 22.00);
        $order = Order::create([
            'store_id' => $store->id,
            'table_session_id' => $ticket->table_session_id,
            'code' => '#CP-WEBHOOK-1',
            'user_id' => $waiter->id,
            'channel' => 'salao',
            'status' => 'pending',
            'payment_method' => 'pix',
            'subtotal' => 22,
            'discount' => 0,
            'delivery_fee' => 0,
            'total' => 22,
            'amount_paid' => 0,
            'change_amount' => 0,
        ]);
        $transaction = PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => 'salao',
            'provider' => 'asaas',
            'billing_type' => 'PIX',
            'asaas_payment_id' => 'asaas-table-confirmed',
            'external_payment_id' => 'asaas-table-confirmed',
            'amount' => 22,
            'status' => 'PENDING',
        ]);
        $payload = [
            'event' => 'PAYMENT_RECEIVED',
            'payment' => ['id' => $transaction->asaas_payment_id],
        ];

        $this->postJson('/asaas/webhook', $payload)->assertOk();
        $this->postJson('/asaas/webhook', $payload)->assertOk();

        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'completed', 'amount_paid' => 22]);
        $this->assertDatabaseHas('payment_transactions', ['id' => $transaction->id, 'status' => 'PAID']);
        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'status' => TableSession::STATUS_CLOSED,
        ]);
        $this->assertDatabaseCount('table_payments', 1);
        $this->assertDatabaseHas('table_payments', [
            'table_session_id' => $ticket->table_session_id,
            'order_id' => $order->id,
            'method' => 'pix',
            'amount' => 22,
        ]);
    }

    public function test_paid_table_stays_in_settling_until_the_waiter_delivers_remaining_ticket(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        $ticket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_READY, 22.00);
        $order = Order::create([
            'store_id' => $store->id,
            'table_session_id' => $ticket->table_session_id,
            'code' => '#CP-READY-1',
            'user_id' => $waiter->id,
            'channel' => 'salao',
            'status' => 'pending',
            'payment_method' => 'pix',
            'subtotal' => 22,
            'discount' => 0,
            'delivery_fee' => 0,
            'total' => 22,
            'amount_paid' => 0,
            'change_amount' => 0,
        ]);
        $transaction = PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => 'salao',
            'provider' => 'asaas',
            'billing_type' => 'PIX',
            'asaas_payment_id' => 'asaas-table-ready-ticket',
            'external_payment_id' => 'asaas-table-ready-ticket',
            'amount' => 22,
            'status' => 'PENDING',
        ]);

        $this->postJson('/asaas/webhook', [
            'event' => 'PAYMENT_RECEIVED',
            'payment' => ['id' => $transaction->asaas_payment_id],
        ])->assertOk();

        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'status' => TableSession::STATUS_SETTLING,
        ]);
        Sanctum::actingAs($waiter, ['garcom']);
        $this->getJson('/api/garcom/pedidos?status=ready')
            ->assertOk()
            ->assertJsonFragment(['id' => $ticket->id]);

        $this->patchJson("/api/garcom/pedidos/{$ticket->id}/entregar")
            ->assertOk()
            ->assertJsonPath('pedido.status', KitchenTicket::STATUS_SERVED);

        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'status' => TableSession::STATUS_CLOSED,
        ]);
    }

    public function test_api_cash_checkout_cancels_pending_table_pix_and_closes_session(): void
    {
        [$waiter, $store] = $this->createStoreUser(['salao']);
        $ticket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_READY, 22.00);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto da comanda',
            'price' => 22,
            'track_stock' => false,
            'is_active' => true,
        ]);
        KitchenTicketItem::where('kitchen_ticket_id', $ticket->id)->update(['product_id' => $product->id]);
        $order = Order::create([
            'store_id' => $store->id,
            'table_session_id' => $ticket->table_session_id,
            'code' => '#CP-PENDING-1',
            'user_id' => $waiter->id,
            'channel' => 'salao',
            'status' => 'pending',
            'payment_method' => 'pix',
            'subtotal' => 22,
            'discount' => 0,
            'delivery_fee' => 0,
            'total' => 22,
            'amount_paid' => 0,
            'change_amount' => 0,
        ]);
        $transaction = PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => 'salao',
            'provider' => 'asaas',
            'billing_type' => 'PIX',
            'asaas_payment_id' => 'asaas-table-pending',
            'external_payment_id' => 'asaas-table-pending',
            'amount' => 22,
            'status' => 'PENDING',
        ]);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'asaas',
            'asaas_api_key' => 'asaas-test-key',
            'is_active' => true,
        ]);
        Http::fake(['*' => Http::response(['deleted' => true, 'id' => 'asaas-table-pending'], 200)]);
        Sanctum::actingAs($waiter, ['salao']);

        $this->postJson("/api/mesas/sessoes/{$ticket->table_session_id}/fechar", [
            'payments' => [['method' => 'dinheiro', 'amount' => 22]],
            'discount' => 0,
        ])->assertCreated();

        $this->assertDatabaseHas('payment_transactions', [
            'id' => $transaction->id,
            'status' => 'CANCELLED',
        ]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => 'cancelled',
        ]);
        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'status' => TableSession::STATUS_CLOSED,
        ]);
        $this->assertDatabaseHas('table_payments', [
            'table_session_id' => $ticket->table_session_id,
            'method' => 'dinheiro',
            'amount' => 22,
        ]);
        Http::assertSent(fn ($request): bool => $request->method() === 'DELETE'
            && str_contains($request->url(), '/payments/asaas-table-pending'));

        $this->postJson('/asaas/webhook', [
            'event' => 'PAYMENT_RECEIVED',
            'payment' => ['id' => $transaction->asaas_payment_id],
        ])->assertOk();
        $this->assertDatabaseHas('payment_transactions', [
            'id' => $transaction->id,
            'status' => 'CANCELLED',
        ]);
        $this->assertDatabaseCount('table_payments', 1);
    }

    public function test_checkout_stays_open_if_provider_cannot_cancel_the_pending_pix(): void
    {
        [$waiter, $store] = $this->createStoreUser(['salao']);
        $ticket = $this->createTicket($store, $waiter, KitchenTicket::STATUS_READY, 22.00);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto da comanda',
            'price' => 22,
            'track_stock' => false,
            'is_active' => true,
        ]);
        KitchenTicketItem::where('kitchen_ticket_id', $ticket->id)->update(['product_id' => $product->id]);
        $order = Order::create([
            'store_id' => $store->id,
            'table_session_id' => $ticket->table_session_id,
            'code' => '#CP-PENDING-FAIL',
            'user_id' => $waiter->id,
            'channel' => 'salao',
            'status' => 'pending',
            'payment_method' => 'pix',
            'subtotal' => 22,
            'discount' => 0,
            'delivery_fee' => 0,
            'total' => 22,
            'amount_paid' => 0,
            'change_amount' => 0,
        ]);
        $transaction = PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => 'salao',
            'provider' => 'asaas',
            'billing_type' => 'PIX',
            'asaas_payment_id' => 'asaas-table-cannot-cancel',
            'external_payment_id' => 'asaas-table-cannot-cancel',
            'amount' => 22,
            'status' => 'PENDING',
        ]);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'asaas',
            'asaas_api_key' => 'asaas-test-key',
            'is_active' => true,
        ]);
        Http::fake(['*' => Http::response(['errors' => [['description' => 'Pagamento já recebido.']]], 400)]);
        Sanctum::actingAs($waiter, ['salao']);

        $this->postJson("/api/mesas/sessoes/{$ticket->table_session_id}/fechar", [
            'payments' => [['method' => 'dinheiro', 'amount' => 22]],
            'discount' => 0,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('payments');

        $this->assertDatabaseHas('payment_transactions', [
            'id' => $transaction->id,
            'status' => 'PENDING',
        ]);
        $this->assertDatabaseHas('orders', ['id' => $order->id, 'status' => 'pending']);
        $this->assertDatabaseHas('table_sessions', [
            'id' => $ticket->table_session_id,
            'status' => TableSession::STATUS_OPEN,
        ]);
        $this->assertDatabaseCount('table_payments', 0);
    }

    public function test_mercado_pago_pending_pix_can_be_cancelled_before_switching_payment_method(): void
    {
        [, $store] = $this->createStoreUser(['garcom']);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'mp-test-access-token',
            'mp_token_expires_at' => now()->addMonths(3),
            'is_active' => true,
        ]);
        Http::fake([
            'https://api.mercadopago.com/v1/payments/mp-table-pending' => Http::response([
                'id' => 'mp-table-pending',
                'status' => 'cancelled',
            ], 200),
        ]);

        app(MercadoPagoPixAdapter::class)->cancelPixCharge($store, 'mp-table-pending');

        Http::assertSent(fn ($request): bool => $request->method() === 'PUT'
            && $request->url() === 'https://api.mercadopago.com/v1/payments/mp-table-pending'
            && $request['status'] === 'cancelled');
    }

    public function test_checkout_tip_is_attributed_to_the_table_waiter_and_reported_for_today(): void
    {
        [$waiter, $store] = $this->createStoreUser(['garcom']);
        [$cashier] = $this->createStoreUser(['salao'], $store);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Almoço',
            'price' => 24,
            'track_stock' => false,
            'is_active' => true,
        ]);
        $table = RestaurantTable::create([
            'store_id' => $store->id,
            'name' => 'Mesa gorjeta',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $store->id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $cashier->id,
            'waiter_user_id' => $waiter->id,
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
            'submitted_at' => now()->subMinutes(5),
            'ready_at' => now()->subMinutes(3),
            'served_at' => now()->subMinute(),
        ]);
        KitchenTicketItem::create([
            'kitchen_ticket_id' => $ticket->id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 1,
            'unit_price' => 24,
            'total_price' => 24,
        ]);
        $this->actingAs($cashier);

        $this->post("/mesas/sessoes/{$session->id}/fechar", [
            'payments' => [['method' => 'dinheiro', 'amount' => 24]],
            'discount' => 0,
            'tip' => 6.50,
        ])->assertRedirect(route('tables.index'));

        $this->assertDatabaseHas('table_payments', [
            'table_session_id' => $session->id,
            'user_id' => $waiter->id,
            'notes' => 'Gorjeta ao garçom',
            'amount' => 6.50,
        ]);

        Sanctum::actingAs($waiter, ['garcom']);
        $this->getJson('/api/garcom/pedidos?status=served')
            ->assertOk()
            ->assertJsonPath('gorjeta_hoje', 6.5)
            ->assertJsonCount(0, 'pedidos');

        $this->actingAs($waiter);
        $this->get('/garcom')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Waiter/Index')->where('tipsToday', 6.5));
    }

    /** @return array{0: User, 1: Store} */
    private function createStoreUser(array $permissions, ?Store $store = null): array
    {
        if (! $store) {
            $plan = Plan::create([
                'name' => 'Plano garçom',
                'slug' => 'plano-garcom-'.Str::lower(Str::random(8)),
                'description' => 'Plano para testes',
                'price' => 99.90,
                'features' => ['garcom', 'salao', 'cozinha'],
                'max_users' => 20,
                'is_active' => true,
            ]);
            $store = Store::create([
                'plan_id' => $plan->id,
                'document_type' => 'cnpj',
                'document_number' => '12'.str_pad((string) random_int(0, 999999999999), 12, '0', STR_PAD_LEFT),
                'legal_name' => 'Loja Teste Ltda',
                'trade_name' => 'Loja Teste',
            ]);
        }

        $suffix = Str::lower(Str::random(8));
        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Garçom de teste',
            'slug' => 'garcom-'.$suffix,
            'permissions' => $permissions,
            'is_admin' => false,
        ]);
        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'garcom-'.$suffix,
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        return [$user, $store];
    }

    private function createTicket(Store $store, ?User $waiter, string $status, float $total = 12.50): KitchenTicket
    {
        $table = RestaurantTable::create([
            'store_id' => $store->id,
            'name' => 'Mesa '.Str::upper(Str::random(4)),
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $store->id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $waiter?->id,
            'waiter_user_id' => $waiter?->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'billing_mode' => TableSession::BILLING_SINGLE,
            'opened_at' => now(),
        ]);
        $ticket = KitchenTicket::create([
            'store_id' => $store->id,
            'table_session_id' => $session->id,
            'sequence' => 1,
            'status' => $status,
            'priority' => 1,
            'submitted_at' => now()->subMinutes(4),
            'ready_at' => in_array($status, [KitchenTicket::STATUS_READY, KitchenTicket::STATUS_SERVED], true) ? now()->subMinutes(2) : null,
            'served_at' => $status === KitchenTicket::STATUS_SERVED ? now()->subMinute() : null,
        ]);
        KitchenTicketItem::create([
            'kitchen_ticket_id' => $ticket->id,
            'product_name' => 'Café especial',
            'quantity' => 1,
            'unit_price' => $total,
            'total_price' => $total,
        ]);

        return $ticket->fresh();
    }
}
