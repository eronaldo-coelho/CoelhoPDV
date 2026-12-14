<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Complement;
use App\Models\ComplementGroup;
use App\Models\KitchenTicket;
use App\Models\KitchenTicketItem;
use App\Models\Product;
use App\Models\RestaurantTable;
use App\Models\Role;
use App\Models\Store;
use App\Models\TableSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RestaurantTableControllerTest extends TestCase
{
    use RefreshDatabase;

    private function createAuthenticatedStoreUser(): User
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Coelho Teste Ltda',
            'trade_name' => 'Coelho Teste',
            'primary_color' => '#2563eb',
            'background_color' => '#f8fafc',
            'sidebar_color' => '#0f172a',
            'accent_color' => '#10b981',
        ]);

        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Salão',
            'slug' => 'salao-'.uniqid(),
            'permissions' => ['salao'],
            'is_admin' => true,
        ]);

        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'owner_test',
            'role' => 'owner',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        $this->actingAs($user);

        return $user;
    }

    public function test_can_delete_free_table(): void
    {
        $user = $this->createAuthenticatedStoreUser();

        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 01',
            'seats' => 4,
            'status' => 'active',
        ]);

        $response = $this->delete("/mesas/{$table->id}");

        $response->assertRedirect(route('tables.index'));
        $response->assertSessionHas('success', 'Mesa removida.');
        $this->assertDatabaseMissing('restaurant_tables', ['id' => $table->id]);
    }

    public function test_deleting_occupied_table_redirects_with_error_instead_of_422(): void
    {
        $user = $this->createAuthenticatedStoreUser();

        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 01',
            'seats' => 4,
            'status' => 'active',
        ]);

        TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $response = $this->delete("/mesas/{$table->id}");

        $response->assertRedirect(route('tables.index'));
        $response->assertSessionHas('error', 'Não é possível excluir uma mesa ocupada. Feche a comanda antes de removê-la.');
        $this->assertDatabaseHas('restaurant_tables', ['id' => $table->id]);
    }

    public function test_can_close_table_session_with_split_payments(): void
    {
        $user = $this->createAuthenticatedStoreUser();

        $category = Category::create([
            'store_id' => $user->store_id,
            'name' => 'Lanches',
            'slug' => 'lanches',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $product = Product::create([
            'store_id' => $user->store_id,
            'category_id' => $category->id,
            'name' => 'Hambúrguer Artesanal',
            'price' => 50.00,
            'cost_price' => 20.00,
            'track_stock' => false,
            'is_active' => true,
        ]);

        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 05',
            'seats' => 4,
            'status' => 'active',
        ]);

        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $ticket = KitchenTicket::create([
            'store_id' => $user->store_id,
            'table_session_id' => $session->id,
            'created_by_user_id' => $user->id,
            'sequence' => 1,
            'status' => KitchenTicket::STATUS_QUEUED,
            'submitted_at' => now(),
        ]);

        KitchenTicketItem::create([
            'kitchen_ticket_id' => $ticket->id,
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 2,
            'unit_price' => 50.00,
            'total_price' => 100.00,
        ]);

        $response = $this->post("/mesas/sessoes/{$session->id}/fechar", [
            'payments' => [
                ['method' => 'pix', 'amount' => 50.00],
                ['method' => 'dinheiro', 'amount' => 50.00],
            ],
            'discount' => 0,
            'tip' => 0,
        ]);

        $response->assertRedirect(route('tables.index'));
        $response->assertSessionHas('success');
        $this->assertDatabaseHas('table_sessions', [
            'id' => $session->id,
            'status' => TableSession::STATUS_CLOSED,
        ]);
        $this->assertDatabaseCount('table_payments', 2);
    }

    public function test_opening_comanda_without_waiter_defaults_to_logged_in_user(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 09',
            'seats' => 4,
            'status' => 'active',
        ]);

        $response = $this->post('/mesas/sessoes', [
            'restaurant_table_id' => $table->id,
            'party_size' => 2,
        ]);

        $response->assertRedirect('/mesas');
        $this->assertDatabaseHas('table_sessions', [
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'waiter_user_id' => $user->id,
            'status' => TableSession::STATUS_OPEN,
        ]);
    }

    public function test_waiter_can_open_the_comanda_page_for_an_active_session(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 12',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $this->get("/mesas/sessoes/{$session->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Tables/Show')
                ->where('session.id', $session->id)
                ->where('session.restaurant_table.name', 'Mesa 12')
                ->where('session.party_size', 2)
            );
    }

    public function test_waiter_can_update_party_size_after_opening_comanda_above_table_capacity(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 10',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $response = $this->from(route('tables.sessions.show', $session))
            ->patch("/mesas/sessoes/{$session->id}/pessoas", [
                'party_size' => 6,
            ]);

        $response->assertRedirect(route('tables.sessions.show', $session));
        $response->assertSessionHas('success', 'Quantidade de pessoas atualizada.');
        $this->assertDatabaseHas('table_sessions', [
            'id' => $session->id,
            'party_size' => 6,
        ]);
    }

    public function test_updating_party_size_requires_at_least_one_person(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 11',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $response = $this->patch("/mesas/sessoes/{$session->id}/pessoas", [
            'party_size' => 0,
        ]);

        $response->assertSessionHasErrors('party_size');
        $this->assertDatabaseHas('table_sessions', [
            'id' => $session->id,
            'party_size' => 2,
        ]);
    }

    public function test_waiter_cannot_update_party_size_for_another_store(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $otherStore = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '98765432100099',
            'legal_name' => 'Outra Loja Ltda',
            'trade_name' => 'Outra Loja',
            'primary_color' => '#2563eb',
            'background_color' => '#f8fafc',
            'sidebar_color' => '#0f172a',
            'accent_color' => '#10b981',
        ]);
        $table = RestaurantTable::create([
            'store_id' => $otherStore->id,
            'name' => 'Mesa Externa',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $otherStore->id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $response = $this->patch("/mesas/sessoes/{$session->id}/pessoas", [
            'party_size' => 6,
        ]);

        $response->assertNotFound();
        $this->assertDatabaseHas('table_sessions', [
            'id' => $session->id,
            'party_size' => 2,
        ]);
    }

    public function test_ticket_complements_are_saved_and_counted_in_table_session(): void
    {
        $user = $this->createAuthenticatedStoreUser();

        $category = Category::create([
            'store_id' => $user->store_id,
            'name' => 'Salgados',
            'slug' => 'salgados',
            'sort_order' => 1,
            'is_active' => true,
        ]);

        $product = Product::create([
            'store_id' => $user->store_id,
            'category_id' => $category->id,
            'name' => 'Coxinha de Frango',
            'price' => 8.00,
            'cost_price' => 3.00,
            'track_stock' => false,
            'is_active' => true,
        ]);

        $group = ComplementGroup::create([
            'store_id' => $user->store_id,
            'name' => 'Adicionais',
            'is_required' => false,
            'min_choices' => 0,
            'max_choices' => 3,
            'is_active' => true,
        ]);

        $complement = Complement::create([
            'store_id' => $user->store_id,
            'complement_group_id' => $group->id,
            'name' => 'Catupiry',
            'price' => 2.50,
            'is_active' => true,
        ]);

        $product->complementGroups()->attach($group->id, [
            'is_required' => false,
            'min_choices' => 0,
            'max_choices' => 3,
        ]);

        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa 02',
            'seats' => 4,
            'status' => 'active',
        ]);

        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $response = $this->post("/mesas/sessoes/{$session->id}/tickets", [
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 2,
                    'complements' => [
                        ['id' => $complement->id],
                    ],
                ],
            ],
        ]);

        $response->assertRedirect();
        $response->assertSessionHasNoErrors();

        $ticketItem = KitchenTicketItem::firstOrFail();
        $this->assertEquals(10.50, (float) $ticketItem->unit_price);
        $this->assertEquals(21.00, (float) $ticketItem->total_price);
        $this->assertSame('Catupiry', $ticketItem->complements[0]['name'] ?? null);
        $this->assertEquals(2.50, (float) ($ticketItem->complements[0]['price'] ?? 0));

        $closeResponse = $this->post("/mesas/sessoes/{$session->id}/fechar", [
            'payments' => [
                ['method' => 'pix', 'amount' => 21.00],
            ],
        ]);

        $closeResponse->assertRedirect(route('tables.index'));
        $this->assertDatabaseHas('orders', [
            'table_session_id' => $session->id,
            'total' => 21.00,
        ]);
    }

    public function test_table_ticket_deducts_stock_when_submitted_and_not_again_when_closed(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $product = Product::create([
            'store_id' => $user->store_id,
            'name' => 'Pastel de Frango',
            'sku' => 'PASTEL-'.uniqid(),
            'price' => 10.00,
            'stock_quantity' => 3,
            'track_stock' => true,
            'is_active' => true,
        ]);
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa Estoque',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $submitResponse = $this->post("/mesas/sessoes/{$session->id}/tickets", [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ]);

        $submitResponse->assertRedirect();
        $submitResponse->assertSessionHasNoErrors();
        $this->assertSame(1, $product->fresh()->stock_quantity);

        $ticket = KitchenTicket::firstOrFail();
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id,
            'type' => 'sale',
            'quantity' => -2,
            'reference' => "table-ticket:{$ticket->id}",
        ]);

        $closeResponse = $this->post("/mesas/sessoes/{$session->id}/fechar", [
            'payments' => [
                ['method' => 'dinheiro', 'amount' => 20.00],
            ],
        ]);

        $closeResponse->assertRedirect(route('tables.index'));
        $closeResponse->assertSessionHasNoErrors();
        $this->assertSame(1, $product->fresh()->stock_quantity);
        $this->assertDatabaseCount('stock_movements', 1);
    }

    public function test_table_ticket_rejects_insufficient_stock_before_reaching_kitchen(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $product = Product::create([
            'store_id' => $user->store_id,
            'name' => 'Pastel de Frango',
            'sku' => 'PASTEL-'.uniqid(),
            'price' => 10.00,
            'stock_quantity' => 1,
            'track_stock' => true,
            'is_active' => true,
        ]);
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa Estoque',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);

        $response = $this->post("/mesas/sessoes/{$session->id}/tickets", [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ]);

        $response->assertSessionHasErrors('items');
        $this->assertDatabaseCount('kitchen_tickets', 0);
        $this->assertSame(1, $product->fresh()->stock_quantity);
        $this->assertDatabaseCount('stock_movements', 0);
    }

    public function test_cancelling_table_ticket_restores_reserved_stock(): void
    {
        $user = $this->createAuthenticatedStoreUser();
        $product = Product::create([
            'store_id' => $user->store_id,
            'name' => 'Pastel de Frango',
            'sku' => 'PASTEL-'.uniqid(),
            'price' => 10.00,
            'stock_quantity' => 3,
            'track_stock' => true,
            'is_active' => true,
        ]);
        $table = RestaurantTable::create([
            'store_id' => $user->store_id,
            'name' => 'Mesa Estoque',
            'seats' => 4,
            'status' => 'active',
        ]);
        $session = TableSession::create([
            'store_id' => $user->store_id,
            'restaurant_table_id' => $table->id,
            'opened_by_user_id' => $user->id,
            'party_size' => 2,
            'status' => TableSession::STATUS_OPEN,
            'opened_at' => now(),
        ]);
        $this->post("/mesas/sessoes/{$session->id}/tickets", [
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ])->assertSessionHasNoErrors();

        $ticket = KitchenTicket::firstOrFail();
        $this->patch("/cozinha/tickets/{$ticket->id}", ['status' => KitchenTicket::STATUS_CANCELLED])
            ->assertRedirect();

        $this->assertSame(3, $product->fresh()->stock_quantity);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id,
            'type' => 'in',
            'quantity' => 2,
            'reason' => 'Cancelamento de Pedido de Mesa',
        ]);
    }
}
