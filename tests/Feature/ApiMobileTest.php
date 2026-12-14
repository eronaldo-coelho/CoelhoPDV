<?php

namespace Tests\Feature;

use App\Models\CashRegister;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\Plan;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Role;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Models\User;
use App\Services\Payments\AsaasPixAdapter;
use App\Services\Payments\MercadoPagoPixAdapter;
use App\Services\Payments\PaymentOrchestrator;
use App\Services\Payments\PixChargeDTO;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ApiMobileTest extends TestCase
{
    use RefreshDatabase;

    private function makeStoreUser(array $permissions, array $planFeatures, string $suffix): array
    {
        $plan = Plan::create([
            'name' => 'Plano '.$suffix,
            'slug' => 'plano-'.$suffix,
            'description' => 'Teste',
            'price' => 49.90,
            'features' => $planFeatures,
            'max_users' => 10,
            'is_active' => true,
        ]);
        $store = Store::create([
            'plan_id' => $plan->id,
            'document_type' => 'cnpj',
            'document_number' => '123456780001'.$suffix,
            'legal_name' => 'Loja '.$suffix.' Ltda',
            'trade_name' => 'Loja '.$suffix,
            'is_active' => true,
        ]);
        $role = Role::create([
            'store_id' => $store->id,
            'name' => 'Operador',
            'slug' => 'operador-'.$suffix,
            'permissions' => $permissions,
            'is_admin' => false,
        ]);
        $user = User::factory()->create([
            'store_id' => $store->id,
            'name' => 'Operador '.$suffix,
            'login' => 'operador'.$suffix,
            'password' => Hash::make('password'),
            'role' => 'operator',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
        Sanctum::actingAs($user, $permissions);

        return [$user, $store];
    }

    public function test_login_returns_token_store_permissions_and_plan_modules(): void
    {
        [$user] = $this->makeStoreUser(['pdv', 'inventory', 'delivery', 'salao', 'garcom'], ['pdv', 'inventory', 'delivery', 'salao', 'garcom'], 'a1');

        $response = $this->postJson('/api/login', ['usuario' => $user->login, 'senha' => 'password'])
            ->assertOk()
            ->assertJsonPath('token_type', 'Bearer')
            ->assertJsonPath('loja.id', $user->store_id)
            ->assertJsonPath('permissoes.0', 'pdv')
            ->assertJsonPath('modulos.pdv', true)
            ->assertJsonPath('modulos.delivery', true)
            ->assertJsonPath('modulos.garcom', true);

        $this->withToken($response->json('token'))
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('modulos.garcom', true)
            ->assertJsonPath('loja.plan.features.4', 'garcom');
    }

    public function test_products_paginate_by_category_and_enforce_store_scope(): void
    {
        [$user, $store] = $this->makeStoreUser(['inventory'], ['inventory'], 'b2');
        $category = Category::create(['store_id' => $store->id, 'name' => 'Bebidas', 'slug' => 'bebidas-b2', 'sort_order' => 2, 'is_active' => true]);
        $product = Product::create(['store_id' => $store->id, 'category_id' => $category->id, 'name' => 'Refrigerante', 'sku' => 'REF-B2', 'barcode' => '111', 'price' => 5, 'stock_quantity' => 10, 'track_stock' => true, 'is_active' => true]);
        $firstCategory = Category::create(['store_id' => $store->id, 'name' => 'Lanches', 'slug' => 'lanches-b2', 'sort_order' => 1, 'is_active' => true]);
        $firstCategoryProduct = Product::create(['store_id' => $store->id, 'category_id' => $firstCategory->id, 'name' => 'Hambúrguer', 'sku' => 'HAM-B2', 'barcode' => '222', 'price' => 12, 'stock_quantity' => 5, 'track_stock' => true, 'is_active' => true]);
        [, $otherStore] = $this->makeStoreUser(['inventory'], ['inventory'], 'c3');
        Sanctum::actingAs($user, ['inventory']);
        Product::create(['store_id' => $otherStore->id, 'name' => 'Produto de outra loja', 'sku' => 'OUT-C3', 'barcode' => '999', 'price' => 9, 'stock_quantity' => 1, 'track_stock' => true, 'is_active' => true]);

        $this->getJson('/api/produtos?per_page=5&page=1')->assertOk()->assertJsonPath('produtos.0.id', $firstCategoryProduct->id)->assertJsonPath('produtos.1.id', $product->id)->assertJsonPath('total', 2);
        $this->getJson('/api/categorias')->assertOk()->assertJsonPath('categorias.0.id', $firstCategory->id);
        $this->getJson('/api/produtos/categoria/'.$category->id.'?per_page=10')->assertOk()->assertJsonPath('produtos.0.id', $product->id);
        $this->getJson('/api/produtos/'.$product->id)->assertOk()->assertJsonPath('produto.id', $product->id);
    }

    public function test_category_crud_and_product_crud_use_authenticated_store(): void
    {
        [, $store] = $this->makeStoreUser(['inventory'], ['inventory'], 'd4');

        $this->postJson('/api/categorias', ['name' => 'Nova Categoria', 'is_active' => true])->assertCreated()->assertJsonPath('categoria.name', 'Nova Categoria');
        $category = Category::where('store_id', $store->id)->firstOrFail();
        $this->putJson('/api/categorias/'.$category->id, ['name' => 'Categoria Editada', 'is_active' => true])->assertOk()->assertJsonPath('categoria.name', 'Categoria Editada');

        $this->postJson('/api/produtos', ['name' => 'Produto API', 'category_id' => $category->id, 'price' => 12.5, 'barcode' => '222', 'stock_quantity' => 3])->assertCreated()->assertJsonPath('produto.name', 'Produto API');
        $product = Product::where('store_id', $store->id)->firstOrFail();
        $this->putJson('/api/produtos/'.$product->id, ['name' => 'Produto API Editado'])->assertOk()->assertJsonPath('produto.name', 'Produto API Editado');
        $this->deleteJson('/api/produtos/'.$product->id)->assertOk();
        $this->assertDatabaseMissing('products', ['id' => $product->id]);
        $this->deleteJson('/api/categorias/'.$category->id)->assertOk();
    }

    public function test_pdv_sale_requires_open_cash_register_and_uses_authenticated_store(): void
    {
        [$user, $store] = $this->makeStoreUser(['pdv'], ['pdv'], 'e5');
        $product = Product::create(['store_id' => $otherStoreId = $store->id, 'name' => 'Item PDV', 'sku' => 'PDV-E5', 'price' => 10, 'stock_quantity' => 4, 'track_stock' => true, 'is_active' => true]);

        $this->postJson('/api/vendas', ['channel' => 'pdv', 'payment_method' => 'pix', 'items' => [['product_id' => $product->id, 'quantity' => 1]]])->assertStatus(422);
        $this->assertDatabaseCount('orders', 0);

        CashRegister::create(['store_id' => $store->id, 'user_id' => $user->id, 'status' => 'open', 'opening_balance' => 0, 'opened_at' => now()]);
        $this->postJson('/api/vendas', ['channel' => 'pdv', 'payment_method' => 'pix', 'items' => [['product_id' => $product->id, 'quantity' => 1]]])
            ->assertCreated()
            ->assertJsonPath('venda.store_id', $store->id)
            ->assertJsonPath('venda.channel', 'pdv');
        $this->assertSame(3, $product->fresh()->stock_quantity);
    }

    public function test_mobile_pix_endpoint_uses_mercado_pago_without_web_csrf_session(): void
    {
        [$user, $store] = $this->makeStoreUser(['pdv'], ['pdv'], 'pix-api');
        CashRegister::create([
            'store_id' => $store->id,
            'user_id' => $user->id,
            'status' => 'open',
            'opening_balance' => 0,
            'opened_at' => now(),
        ]);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'fake-mercado-pago-token',
            'is_active' => true,
        ]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto Pix',
            'sku' => 'PIX-API',
            'price' => 12.50,
            'stock_quantity' => 5,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $mercadoPagoAdapter = \Mockery::mock(MercadoPagoPixAdapter::class);
        $mercadoPagoAdapter->shouldReceive('createPixCharge')
            ->once()
            ->andReturn(new PixChargeDTO(
                provider: 'mercadopago',
                externalPaymentId: 'pay_mobile_pix_123',
                qrCodeBase64: 'cXJjb2RlLWltYWdl',
                copyPaste: '00020126580014br.gov.bcb.pix',
            ));
        $orchestrator = new PaymentOrchestrator(
            \Mockery::mock(AsaasPixAdapter::class),
            $mercadoPagoAdapter,
        );
        $this->app->instance(PaymentOrchestrator::class, $orchestrator);

        $this->postJson('/api/pix', [
            'channel' => 'pdv',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])
            ->assertOk()
            ->assertJsonPath('provider', 'mercadopago')
            ->assertJsonPath('qr_code_base64', 'cXJjb2RlLWltYWdl')
            ->assertJsonPath('copy_paste', '00020126580014br.gov.bcb.pix')
            ->assertJsonPath('order_id', Order::query()->value('id'));

        $this->assertDatabaseHas('orders', [
            'id' => Order::query()->value('id'),
            'status' => 'pending',
            'amount_paid' => 0,
        ]);
        $this->assertDatabaseCount('cash_movements', 0);
    }

    public function test_new_pix_payments_do_not_fall_back_to_asaas(): void
    {
        [$user, $store] = $this->makeStoreUser(['pdv'], ['pdv'], 'no-asaas');
        CashRegister::create([
            'store_id' => $store->id,
            'user_id' => $user->id,
            'status' => 'open',
            'opening_balance' => 0,
            'opened_at' => now(),
        ]);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'asaas',
            'asaas_api_key' => 'legacy-asaas-key',
            'is_active' => true,
        ]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto sem Mercado Pago',
            'sku' => 'NO-ASAAS-PIX',
            'price' => 10,
            'stock_quantity' => 2,
            'track_stock' => true,
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/pix', [
            'channel' => 'pdv',
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
        ])->assertUnprocessable();

        $this->assertSame('Conecte o Mercado Pago para receber pagamentos Pix.', $response->json('error'));
        $this->assertDatabaseCount('orders', 0);
        $this->assertSame(2, $product->fresh()->stock_quantity);
    }

    public function test_delivery_order_creation_and_status_are_store_scoped(): void
    {
        [, $store] = $this->makeStoreUser(['delivery'], ['delivery'], 'f6');
        $product = Product::create(['store_id' => $store->id, 'name' => 'Item Delivery', 'sku' => 'DEL-F6', 'price' => 15, 'stock_quantity' => 2, 'track_stock' => true, 'is_active' => true, 'channel' => 'both']);

        $this->postJson('/api/delivery/pedidos', ['payment_method' => 'dinheiro', 'delivery_address' => 'Rua A, 100', 'items' => [['product_id' => $product->id, 'quantity' => 1]]])
            ->assertCreated()->assertJsonPath('pedido.channel', 'delivery')->assertJsonPath('pedido.status', 'pending');
        $order = Order::firstOrFail();
        $this->patchJson('/api/delivery/pedidos/'.$order->id.'/status', ['status' => 'preparing'])->assertOk()->assertJsonPath('pedido.status', 'preparing');
    }

    public function test_tables_api_opens_session_sends_ticket_and_closes_sale(): void
    {
        [, $store] = $this->makeStoreUser(['salao'], ['salao'], 'g7');
        $product = Product::create(['store_id' => $store->id, 'name' => 'Prato Mesa', 'sku' => 'MESA-G7', 'price' => 20, 'stock_quantity' => 5, 'track_stock' => true, 'is_active' => true]);
        $tableResponse = $this->postJson('/api/mesas', ['name' => 'Mesa 01', 'seats' => 4])->assertCreated();
        $tableId = $tableResponse->json('mesa.id');

        $sessionResponse = $this->postJson('/api/mesas/sessoes', ['restaurant_table_id' => $tableId, 'party_size' => 2])->assertCreated();
        $sessionId = $sessionResponse->json('sessao.id');
        $this->postJson('/api/mesas/sessoes/'.$sessionId.'/tickets', ['items' => [['product_id' => $product->id, 'quantity' => 1]]])->assertCreated();
        $this->postJson('/api/mesas/sessoes/'.$sessionId.'/fechar', ['payments' => [['method' => 'pix', 'amount' => 20]]])->assertCreated()->assertJsonPath('venda.channel', 'salao');
        $this->assertSame(4, $product->fresh()->stock_quantity);
    }

    public function test_customers_crm_and_addresses_are_store_scoped(): void
    {
        [, $store] = $this->makeStoreUser(['customers'], ['customers'], 'i9');
        $response = $this->postJson('/api/clientes', ['first_name' => 'Maria', 'last_name' => 'Silva', 'phone' => '(11) 99999-0000', 'email' => 'maria@api.test']);
        $response->assertCreated()->assertJsonPath('cliente.store_id', $store->id);
        $customerId = $response->json('cliente.id');
        $this->postJson('/api/clientes/'.$customerId.'/enderecos', ['label' => 'Casa', 'postal_code' => '01001-000', 'state' => 'SP', 'city' => 'São Paulo', 'neighborhood' => 'Centro', 'street' => 'Rua A', 'number' => '100']);
        $this->getJson('/api/clientes?q=Maria')->assertOk()->assertJsonPath('total', 1);
    }

    public function test_cash_coupon_and_stock_movement_apis(): void
    {
        [$user, $store] = $this->makeStoreUser(['caixa', 'inventory', 'coupons', 'pdv'], ['caixa', 'inventory', 'coupons', 'pdv'], 'j1');
        $product = Product::create(['store_id' => $store->id, 'name' => 'Item API', 'sku' => 'API-J1', 'barcode' => 'API-J1-BARCODE', 'price' => 10, 'stock_quantity' => 5, 'track_stock' => true, 'is_active' => true]);
        $this->postJson('/api/caixa/abrir', ['opening_balance' => 100])->assertCreated();
        $this->postJson('/api/produtos/'.$product->id.'/estoque/movimento', ['type' => 'in', 'quantity' => 5])
            ->assertOk()
            ->assertJsonPath('produto.stock_quantity', 10)
            ->assertJsonPath('movimentacao.reason', 'Movimentação via API');

        $this->postJson('/api/produtos/'.$product->id.'/estoque/movimento', ['type' => 'adjustment', 'quantity' => 10, 'reason' => 'Inventário'])
            ->assertOk()
            ->assertJsonPath('produto.stock_quantity', 10)
            ->assertJsonPath('movimentacao.previous_stock', 10)
            ->assertJsonPath('movimentacao.new_stock', 10);
        $this->postJson('/api/cupons/validar', ['code' => 'DESC10', 'subtotal' => 100, 'channel' => 'pdv'])->assertStatus(422);
        $this->postJson('/api/cupons', ['code' => 'DESC10', 'discount_type' => 'percentage', 'discount_value' => 10, 'applicable_channels' => 'pdv'])->assertCreated();
        $this->postJson('/api/cupons/validar', ['code' => 'DESC10', 'subtotal' => 100, 'channel' => 'pdv'])->assertOk()->assertJsonPath('discount', 10);
        $this->postJson('/api/caixa/movimento', ['type' => 'supply', 'amount' => 50, 'description' => 'Suprimento'])->assertCreated();
        $this->postJson('/api/caixa/fechar', ['closing_balance' => 150])->assertOk()->assertJsonPath('caixa.status', 'closed');
    }

    public function test_sales_user_can_validate_a_coupon_without_coupon_management_permission(): void
    {
        [$user, $store] = $this->makeStoreUser(['pdv'], ['pdv'], 'coupon-pdv');
        Coupon::create([
            'store_id' => $store->id,
            'code' => 'MOBILE10',
            'name' => 'Desconto móvel',
            'discount_type' => 'percentage',
            'discount_value' => 10,
            'applicable_channels' => 'pdv',
            'is_active' => true,
        ]);
        Sanctum::actingAs($user, ['pdv']);

        $this->postJson('/api/cupons/validar', [
            'code' => 'mobile10',
            'subtotal' => 100,
            'channel' => 'pdv',
        ])->assertOk()
            ->assertJsonPath('valid', true)
            ->assertJsonPath('coupon.code', 'MOBILE10')
            ->assertJsonPath('discount', 10);

        $this->postJson('/api/cupons/validar', [
            'code' => 'INEXISTENTE',
            'subtotal' => 100,
            'channel' => 'pdv',
        ])->assertUnprocessable()
            ->assertJsonPath('valid', false)
            ->assertJsonPath('message', 'Cupom "INEXISTENTE" não encontrado.');
    }

    public function test_permission_from_plan_and_role_is_required_for_api_routes(): void
    {
        $this->makeStoreUser(['dashboard'], ['dashboard'], 'h8');

        $this->getJson('/api/vendas')->assertForbidden();
        $this->getJson('/api/delivery/pedidos')->assertForbidden();
        $this->getJson('/api/mesas')->assertForbidden();
        $this->getJson('/api/clientes')->assertForbidden();
    }

    public function test_product_creation_accepts_multipart_image_and_saves_it_as_primary(): void
    {
        Storage::fake('public');
        [$user, $store] = $this->makeStoreUser(['inventory'], ['inventory'], 'img1');

        $response = $this->post('/api/produtos', [
            'name' => 'Produto com foto',
            'price' => 12.5,
            'stock_quantity' => 3,
            'imagem' => UploadedFile::fake()->image('produto.jpg', 800, 600),
        ]);

        $response->assertCreated()
            ->assertJsonPath('produto.primary_image.is_primary', true);

        $imageUrl = $response->json('produto.image_url');
        $this->assertIsString($imageUrl);
        $this->assertStringStartsWith('/storage/product_images/', $imageUrl);

        $product = Product::where('store_id', $store->id)->firstOrFail();
        $this->assertNotNull($product->image_path);
        Storage::disk('public')->assertExists($product->image_path);
    }

    public function test_setting_mobile_primary_photo_moves_it_to_the_first_gallery_position(): void
    {
        [, $store] = $this->makeStoreUser(['inventory'], ['inventory'], 'img-primary');
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto com duas fotos',
            'sku' => 'MOBILE-MEDIA-01',
            'price' => 20,
            'image_path' => 'product_images/antiga.jpg',
        ]);
        ProductImage::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'image_path' => 'product_images/primeira.jpg',
            'is_primary' => true,
            'sort_order' => 0,
        ]);
        $secondImage = ProductImage::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'image_path' => 'product_images/segunda.jpg',
            'is_primary' => false,
            'sort_order' => 1,
        ]);

        $this->patchJson('/api/produtos/imagens/'.$secondImage->id.'/principal')->assertOk();

        $this->assertSame('product_images/segunda.jpg', $product->fresh()->image_path);
        $this->assertDatabaseHas('product_images', [
            'id' => $secondImage->id,
            'is_primary' => true,
            'sort_order' => 0,
        ]);
    }

    public function test_coupon_creation_accepts_applicable_channel_alias(): void
    {
        [, $store] = $this->makeStoreUser(['coupons'], ['coupons'], 'cupom-alias');

        $this->postJson('/api/cupons', [
            'code' => 'BEMVINDO',
            'discount_type' => 'fixed',
            'discount_value' => 10,
            'applicable_channel' => 'all',
            'first_order_only' => false,
            'is_active' => true,
        ])
            ->assertCreated()
            ->assertJsonPath('cupom.applicable_channels', 'all');

        $this->assertDatabaseHas('coupons', [
            'store_id' => $store->id,
            'code' => 'BEMVINDO',
            'applicable_channels' => 'all',
        ]);
    }
}
