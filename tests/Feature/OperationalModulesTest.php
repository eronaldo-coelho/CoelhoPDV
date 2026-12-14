<?php

namespace Tests\Feature;

use App\Models\NfeDocument;
use App\Models\Order;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Role;
use App\Models\StockMovement;
use App\Models\Store;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OperationalModulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_purchase_receipt_updates_stock_cost_and_audit_once(): void
    {
        [$user, $store] = $this->createUserWithPermissions(['purchasing', 'activity.logs']);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto de teste',
            'sku' => 'SKU-'.uniqid(),
            'price' => 20,
            'cost_price' => 5,
            'stock_quantity' => 3,
            'track_stock' => true,
            'is_active' => true,
        ]);
        $supplier = Supplier::create([
            'store_id' => $store->id,
            'name' => 'Fornecedor de teste',
            'is_active' => true,
        ]);
        $this->actingAs($user);

        $this->post('/compras', [
            'supplier_id' => $supplier->id,
            'purchased_at' => '2026-12-12',
            'items' => [['product_id' => $product->id, 'quantity' => 4, 'unit_cost' => 8.5]],
        ])->assertRedirect();

        $purchase = Purchase::query()->firstOrFail();
        $this->assertSame('draft', $purchase->status);
        $this->assertSame(3, $product->fresh()->stock_quantity);

        $this->post('/compras/'.$purchase->id.'/receber')->assertRedirect();
        $this->post('/compras/'.$purchase->id.'/receber')->assertRedirect();

        $this->assertSame('received', $purchase->fresh()->status);
        $this->assertSame(7, $product->fresh()->stock_quantity);
        $this->assertSame(8.5, $product->fresh()->cost_price);
        $this->assertDatabaseCount('stock_movements', 1);
        $this->assertDatabaseHas('stock_movements', ['reference' => 'COMPRA-'.$purchase->id, 'quantity' => 4]);
        $this->assertDatabaseCount('activity_logs', 1);
        $this->get('/auditoria')->assertOk()->assertInertia(fn (Assert $page) => $page->component('ActivityLogs/Index'));
    }

    public function test_sales_history_cancels_only_unpaid_pending_orders_and_restores_stock(): void
    {
        [$user, $store] = $this->createUserWithPermissions(['sales.history']);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto vendido',
            'sku' => 'SKU-'.uniqid(),
            'price' => 10,
            'stock_quantity' => 3,
            'track_stock' => true,
            'is_active' => true,
        ]);
        $order = Order::create([
            'store_id' => $store->id,
            'code' => '#CP-'.uniqid(),
            'channel' => 'delivery',
            'status' => 'pending',
            'payment_method' => 'dinheiro',
            'subtotal' => 20,
            'total' => 20,
            'amount_paid' => 0,
        ]);
        $order->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 2,
            'unit_price' => 10,
            'total_price' => 20,
        ]);
        StockMovement::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'type' => 'sale',
            'quantity' => -2,
            'previous_stock' => 5,
            'new_stock' => 3,
            'reason' => 'Venda Delivery',
            'reference' => $order->code,
            'user_id' => $user->id,
        ]);

        $this->actingAs($user)->get('/vendas')->assertOk();
        $this->post('/vendas/'.$order->id.'/cancelar')->assertRedirect();

        $this->assertSame('cancelled', $order->fresh()->status);
        $this->assertSame(5, $product->fresh()->stock_quantity);
        $this->assertDatabaseHas('activity_logs', ['action' => 'order.cancelled', 'subject_id' => (string) $order->id]);
    }

    public function test_sales_history_and_fiscal_archive_are_store_scoped_and_permission_protected(): void
    {
        [$user, $store] = $this->createUserWithPermissions(['nfe']);
        $otherStore = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '98765432000100',
            'legal_name' => 'Outra loja Ltda',
            'trade_name' => 'Outra loja',
        ]);
        $foreignOrder = Order::create([
            'store_id' => $otherStore->id,
            'code' => '#CP-'.uniqid(),
            'channel' => 'pdv',
            'status' => 'completed',
            'payment_method' => 'pix',
            'subtotal' => 10,
            'total' => 10,
            'amount_paid' => 10,
        ]);
        $foreignDocument = NfeDocument::create([
            'store_id' => $otherStore->id,
            'order_id' => $foreignOrder->id,
            'model' => '65',
            'number' => 17,
            'series' => '1',
            'status' => 'autorizada',
            'xml_authorized' => '<xml>privado</xml>',
            'total' => 10,
        ]);
        $this->actingAs($user);

        $this->get('/nfe')->assertOk()->assertInertia(fn (Assert $page) => $page->component('Nfe/Archive')->has('documents.data', 0));
        $this->get('/nfe/'.$foreignDocument->id.'/xml')->assertNotFound();
        $this->get('/vendas')->assertForbidden();
    }

    /** @param array<int, string> $permissions @return array{0: User, 1: Store} */
    private function createUserWithPermissions(array $permissions): array
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Operacional Ltda',
            'trade_name' => 'Loja Operacional',
        ]);
        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Operador',
            'slug' => 'operador-'.uniqid(),
            'permissions' => $permissions,
            'is_admin' => false,
        ]);
        $user = User::factory()->create([
            'store_id' => $store->id,
            'login' => 'operador-'.uniqid(),
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);

        return [$user, $store];
    }
}
