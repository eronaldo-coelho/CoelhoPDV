<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Coupon;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Models\User;
use App\Services\Payments\PaymentOrchestrator;
use App\Services\Payments\PixChargeDTO;
use App\Services\Payments\PixGatewayInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class DigitalMenuTest extends TestCase
{
    use RefreshDatabase;

    private function createStore(array $overrides = []): Store
    {
        return Store::create(array_merge([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Pizzaria Teste Ltda',
            'trade_name' => 'Pizzaria Teste',
            'phone' => '(11) 99999-9999',
            'is_active' => true,
            'digital_menu_enabled' => true,
            'digital_menu_slug' => 'pizzaria-teste',
            'digital_menu_theme' => 'modern',
            'digital_menu_primary_color' => '#ea580c',
            'digital_menu_secondary_color' => '#1c1917',
            'delivery_neighborhood_fees' => [
                ['neighborhood' => 'Centro', 'fee' => 7.50],
            ],
        ], $overrides));
    }

    private function checkoutPayload(Product $product, array $overrides = []): array
    {
        return array_merge([
            'first_name' => 'João',
            'last_name' => 'Silva',
            'whatsapp' => '(11) 98888-7777',
            'postal_code' => '01001-000',
            'street' => 'Praça da Sé',
            'number' => '100',
            'neighborhood' => 'Centro',
            'city' => 'São Paulo',
            'state' => 'SP',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ], $overrides);
    }

    public function test_freight_quote_includes_estimated_delivery_time_when_enabled(): void
    {
        $this->createStore([
            'delivery_latitude' => 0,
            'delivery_longitude' => 0,
            'digital_menu_show_delivery_time' => true,
            'digital_menu_preparation_minutes' => 30,
            'digital_menu_delivery_minutes_per_km' => 5,
        ]);
        Http::fake(fn () => Http::response([['lat' => '0', 'lon' => '0.018']], 200));

        $response = $this->postJson('/loja/pizzaria-teste/frete', [
            'postal_code' => '01001-000',
            'street' => 'Praça da Sé',
            'number' => '100',
            'neighborhood' => 'Centro',
            'city' => 'São Paulo',
            'state' => 'SP',
        ]);

        $response->assertOk()->assertJson([
            'source' => 'neighborhood',
            'distance_km' => 2.0,
            'estimated_delivery_minutes' => 40,
        ]);
    }

    public function test_digital_menu_receives_ordered_product_photos_and_video_url(): void
    {
        $store = $this->createStore();
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto com vídeo',
            'sku' => 'MENU-MEDIA-01',
            'price' => 15.00,
            'image_path' => 'product_images/foto-legada.jpg',
            'video_path' => 'product_videos/apresentacao.mp4',
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);
        ProductImage::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'image_path' => 'product_images/capa.jpg',
            'is_primary' => true,
            'sort_order' => 0,
        ]);
        ProductImage::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'image_path' => 'product_images/detalhe.jpg',
            'is_primary' => false,
            'sort_order' => 1,
        ]);

        $this->get('/loja/pizzaria-teste')->assertOk()->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Show')
            ->where('apiBase', '/loja/pizzaria-teste')
            ->where('products.0.video_url', '/storage/product_videos/apresentacao.mp4')
            ->where('products.0.images.0.image_url', '/storage/product_images/capa.jpg')
            ->where('products.0.images.1.image_url', '/storage/product_images/detalhe.jpg')
            ->where('products.0.images.2.image_url', '/storage/product_images/foto-legada.jpg')
        );
    }

    public function test_digital_menu_receives_current_opening_status(): void
    {
        $store = $this->createStore([
            'enforce_opening_hours' => true,
            'opening_hours' => array_fill_keys(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], [
                'open' => true,
                'intervals' => [['start' => '00:00', 'end' => '23:59']],
            ]),
        ]);

        $this->get('/loja/pizzaria-teste')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('DigitalMenu/Show')
                ->where('isOpenNow', true)
            );

        $store->update([
            'opening_hours' => array_fill_keys(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], [
                'open' => false,
                'intervals' => [],
            ]),
        ]);

        $this->get('/loja/pizzaria-teste')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('DigitalMenu/Show')
                ->where('isOpenNow', false)
            );
    }

    public function test_digital_menu_shows_only_delivery_products_and_respects_enabled_toggle(): void
    {
        $store = $this->createStore();
        $category = Category::create([
            'store_id' => $store->id,
            'name' => 'Pizzas',
            'slug' => 'pizzas',
        ]);

        Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Pizza Calabresa',
            'price' => 49.90,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        Product::create([
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Balcão Exclusivo',
            'price' => 10.00,
            'is_active' => true,
            'channel' => 'pdv_only',
        ]);

        $response = $this->get('/loja/pizzaria-teste');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Show')
            ->where('store.digital_menu_theme', 'modern')
            ->where('store.digital_menu_primary_color', '#ea580c')
            ->has('products', 1)
            ->where('products.0.name', 'Pizza Calabresa')
        );

        // Disable digital menu
        $store->update(['digital_menu_enabled' => false]);

        $disabledResponse = $this->get('/loja/pizzaria-teste');
        $disabledResponse->assertStatus(200);
        $disabledResponse->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Disabled')
        );
    }

    public function test_digital_menu_orders_categories_and_products_by_category_display_order(): void
    {
        $store = $this->createStore();
        $beverages = Category::create([
            'store_id' => $store->id,
            'name' => 'Bebidas',
            'slug' => 'bebidas-menu-ordem',
            'sort_order' => 2,
        ]);
        $snacks = Category::create([
            'store_id' => $store->id,
            'name' => 'Lanches',
            'slug' => 'lanches-menu-ordem',
            'sort_order' => 1,
        ]);
        $snackProduct = Product::create([
            'store_id' => $store->id,
            'category_id' => $snacks->id,
            'name' => 'X-Tudo',
            'price' => 25,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);
        $beverageProduct = Product::create([
            'store_id' => $store->id,
            'category_id' => $beverages->id,
            'name' => 'Água',
            'price' => 4,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);
        $uncategorizedProduct = Product::create([
            'store_id' => $store->id,
            'name' => 'Acessório',
            'price' => 8,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        $this->get('/loja/pizzaria-teste')->assertOk()->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Show')
            ->where('categories.0.id', $snacks->id)
            ->where('categories.1.id', $beverages->id)
            ->where('products.0.id', $snackProduct->id)
            ->where('products.1.id', $beverageProduct->id)
            ->where('products.2.id', $uncategorizedProduct->id)
        );
    }

    public function test_digital_menu_resolves_custom_domain_and_subdomain_at_root(): void
    {
        $store = $this->createStore([
            'digital_menu_slug' => 'burger-vip',
            'digital_menu_subdomain' => 'burgervip',
            'digital_menu_custom_domain' => 'cardapio.burgervip.com.br',
            'digital_menu_theme' => 'dark',
        ]);

        $subRes = $this->get('http://burgervip.coelhopdv.coelhovps.com.br/');
        $subRes->assertStatus(200);
        $subRes->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Show')
            ->where('store.id', $store->id)
            ->where('apiBase', '')
            ->where('store.digital_menu_theme', 'dark')
        );

        $customRes = $this->get('http://cardapio.burgervip.com.br/');
        $customRes->assertStatus(200);
        $customRes->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Show')
            ->where('store.id', $store->id)
            ->where('apiBase', '')
        );
    }

    public function test_digital_menu_calculates_freight_validates_coupon_creates_crm_customer_and_pix_order(): void
    {
        $store = $this->createStore();

        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'fake-token',
            'is_active' => true,
        ]);

        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'X-Tudo Artesanal',
            'price' => 35.00,
            'stock_quantity' => 10,
            'track_stock' => true,
            'is_active' => true,
            'channel' => 'both',
        ]);

        Coupon::create([
            'store_id' => $store->id,
            'code' => 'BEMVINDO10',
            'discount_type' => 'fixed',
            'discount_value' => 10.00,
            'applicable_channels' => 'delivery',
            'is_active' => true,
        ]);

        // Mock Pix gateway
        $fakeGateway = new class implements PixGatewayInterface
        {
            public function createPixCharge(
                Store $store,
                float $amount,
                string $referenceId,
                string $description,
                array $customerData = []
            ): PixChargeDTO {
                return new PixChargeDTO(
                    provider: 'mercadopago',
                    externalPaymentId: 'mp_123456',
                    qrCodeBase64: 'ZmFrZV9xcl9jb2Rl',
                    copyPaste: '00020126580014br.gov.bcb.pix0136fake-key',
                );
            }

            public function cancelPixCharge(Store $store, string $paymentId): void {}
        };

        $this->app->bind(PaymentOrchestrator::class, function () use ($fakeGateway) {
            return new class($fakeGateway) extends PaymentOrchestrator
            {
                public function __construct(private readonly PixGatewayInterface $gateway) {}

                public function resolveGateway(Store $store): PixGatewayInterface
                {
                    return $this->gateway;
                }
            };
        });

        // 1. Calculate freight by neighborhood
        $freightRes = $this->postJson('/loja/pizzaria-teste/frete', [
            'postal_code' => '01001-000',
            'street' => 'Praça da Sé',
            'number' => '100',
            'neighborhood' => 'Centro',
            'city' => 'São Paulo',
            'state' => 'SP',
        ]);
        $freightRes->assertOk()->assertJson([
            'fee' => 7.5,
            'out_of_range' => false,
            'source' => 'neighborhood',
        ]);

        // 2. Validate coupon
        $couponRes = $this->postJson('/loja/pizzaria-teste/cupom', [
            'code' => 'BEMVINDO10',
            'subtotal' => 70.00,
        ]);
        $couponRes->assertOk()->assertJson([
            'valid' => true,
            'code' => 'BEMVINDO10',
            'discount' => 10.0,
        ]);

        // 3. Create PIX order (must save customer & address in CRM)
        $orderRes = $this->postJson('/loja/pizzaria-teste/pedidos/pix', [
            'first_name' => 'João',
            'last_name' => 'Silva',
            'whatsapp' => '(11) 98888-7777',
            'postal_code' => '01001-000',
            'street' => 'Praça da Sé',
            'number' => '100',
            'neighborhood' => 'Centro',
            'city' => 'São Paulo',
            'state' => 'SP',
            'coupon_code' => 'BEMVINDO10',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 2],
            ],
        ]);

        $orderRes->assertOk()->assertJson([
            'subtotal' => 70.0,
            'discount' => 10.0,
            'delivery_fee' => 7.5,
            'total' => 67.5,
            'status' => 'PENDING',
            'copy_paste' => '00020126580014br.gov.bcb.pix0136fake-key',
        ]);

        $customer = Customer::withoutGlobalScope('store')->where('store_id', $store->id)->first();
        $this->assertNotNull($customer);
        $this->assertSame('João', $customer->first_name);
        $this->assertSame('Silva', $customer->last_name);
        $this->assertSame('(11) 98888-7777', $customer->phone);
        $this->assertSame('Cardápio Digital', $customer->customer_source);

        $address = CustomerAddress::where('customer_id', $customer->id)->first();
        $this->assertNotNull($address);
        $this->assertSame('01001-000', $address->postal_code);
        $this->assertSame('Centro', $address->neighborhood);

        $order = Order::withoutGlobalScope('store')->find($orderRes->json('order_id'));
        $this->assertNotNull($order);
        $this->assertSame('delivery', $order->channel);
        $this->assertSame('pix', $order->payment_method);
        $this->assertSame(67.5, (float) $order->total);

        // 4. Poll PIX status
        $txId = $orderRes->json('transaction_id');
        $statusRes = $this->getJson("/loja/pizzaria-teste/pix/{$txId}/status");
        $statusRes->assertOk()->assertJson([
            'transaction_id' => $txId,
            'status' => 'PENDING',
        ]);
    }

    public function test_merchant_can_update_digital_menu_settings(): void
    {
        $store = $this->createStore();
        $user = User::create([
            'store_id' => $store->id,
            'name' => 'Lojista',
            'login' => 'lojista_teste',
            'email' => 'lojista@teste.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $res = $this->actingAs($user)->post('/configuracoes/cardapio-digital', [
            'digital_menu_enabled' => true,
            'digital_menu_slug' => 'minha-nova-loja',
            'digital_menu_subdomain' => 'minhanovaloja',
            'digital_menu_custom_domain' => 'pedido.minhanovaloja.com.br',
            'digital_menu_theme' => 'vibrant',
            'digital_menu_primary_color' => '#7c3aed',
            'digital_menu_secondary_color' => '#2e1065',
            'digital_menu_description' => 'Bem-vindo!',
        ]);

        $res->assertRedirect();
        $store->refresh();
        $this->assertSame('minha-nova-loja', $store->digital_menu_slug);
        $this->assertSame('minhanovaloja', $store->digital_menu_subdomain);
        $this->assertSame('pedido.minhanovaloja.com.br', $store->digital_menu_custom_domain);
        $this->assertSame('vibrant', $store->digital_menu_theme);
        $this->assertSame('#7c3aed', $store->digital_menu_primary_color);
    }

    public function test_automatic_credit_card_payment_uses_the_configured_installment_surcharge(): void
    {
        $store = $this->createStore();
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'fake-token',
            'mp_public_key' => 'APP_USR-public-key',
            'is_active' => true,
            'credit_enabled' => true,
            'digital_menu_auto_charge' => true,
            'credit_min_amount' => 5,
            'credit_max_installments' => 6,
            'credit_interest_percent' => 10,
        ]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Pedido de teste',
            'price' => 20,
            'stock_quantity' => 10,
            'track_stock' => true,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/v1/payments' => Http::response([
                'id' => 987654,
                'status' => 'approved',
            ], 201),
        ]);

        $response = $this->postJson('/loja/pizzaria-teste/pedidos/cartao', $this->checkoutPayload($product, [
            'payment_method' => 'credito',
            'token' => 'card-token-from-brick',
            'payment_method_id' => 'visa',
            'issuer_id' => 123,
            'installments' => 3,
            'payer' => [
                'email' => 'cliente@example.com',
                'identification' => ['type' => 'CPF', 'number' => '12345678909'],
            ],
        ]));

        $response->assertOk()->assertJson([
            'payment_method' => 'credito',
            'status' => 'PAID',
            'total' => 33.0,
        ]);

        $order = Order::withoutGlobalScopes()->findOrFail($response->json('order_id'));
        $this->assertSame('credito', $order->payment_method);
        $this->assertSame(27.5, (float) $order->total);
        $this->assertSame(33.0, (float) $order->amount_paid);
        $this->assertDatabaseHas('payment_transactions', [
            'order_id' => $order->id,
            'status' => 'PAID',
            'amount' => 33,
        ]);

        Http::assertSent(fn (ClientRequest $request): bool => $request->url() === 'https://api.mercadopago.com/v1/payments'
            && (float) $request['transaction_amount'] === 33.0
            && $request['installments'] === 3
            && $request['payment_method_id'] === 'visa'
            && $request->hasHeader('X-Idempotency-Key')
        );
    }

    public function test_rejected_automatic_card_payment_restores_stock_and_cancels_the_order(): void
    {
        $store = $this->createStore();
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'fake-token',
            'mp_public_key' => 'APP_USR-public-key',
            'is_active' => true,
            'credit_enabled' => true,
            'digital_menu_auto_charge' => true,
            'credit_min_amount' => 5,
            'credit_max_installments' => 6,
            'credit_interest_percent' => 0,
        ]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Produto com estoque',
            'price' => 20,
            'stock_quantity' => 4,
            'track_stock' => true,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'api.mercadopago.com/v1/payments' => Http::response([
                'id' => 987655,
                'status' => 'rejected',
            ], 201),
        ]);

        $response = $this->postJson('/loja/pizzaria-teste/pedidos/cartao', $this->checkoutPayload($product, [
            'payment_method' => 'credito',
            'token' => 'card-token-from-brick',
            'payment_method_id' => 'visa',
            'issuer_id' => 123,
            'installments' => 1,
            'payer' => [
                'email' => 'cliente@example.com',
                'identification' => ['type' => 'CPF', 'number' => '12345678909'],
            ],
        ]));

        $response->assertUnprocessable()->assertJson([
            'error' => 'O Mercado Pago não aprovou esse cartão. Tente novamente ou escolha outra forma de pagamento.',
        ]);

        $order = Order::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertSame('cancelled', $order->status);
        $this->assertSame(4, (int) $product->fresh()->stock_quantity);
        $this->assertDatabaseHas('payment_transactions', [
            'order_id' => $order->id,
            'status' => 'REJECTED',
        ]);
    }

    public function test_cash_checkout_confirms_payment_at_delivery_without_creating_a_gateway_transaction(): void
    {
        $store = $this->createStore();
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'cash_enabled' => true,
            'is_active' => false,
        ]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Pedido em dinheiro',
            'price' => 20,
            'stock_quantity' => 10,
            'track_stock' => true,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        $response = $this->postJson('/loja/pizzaria-teste/pedidos/pix', $this->checkoutPayload($product, [
            'payment_method' => 'dinheiro',
        ]));

        $response->assertOk()->assertJson([
            'payment_method' => 'dinheiro',
            'status' => 'AWAITING_DELIVERY_PAYMENT',
            'message' => 'Pedido confirmado. O pagamento será realizado na entrega em dinheiro.',
        ]);

        $order = Order::withoutGlobalScopes()->findOrFail($response->json('order_id'));
        $this->assertSame('pending', $order->status);
        $this->assertSame('dinheiro', $order->payment_method);
        $this->assertSame(0.0, (float) $order->amount_paid);
        $this->assertDatabaseMissing('payment_transactions', ['order_id' => $order->id]);
    }

    public function test_delivery_panel_hides_unpaid_online_orders_and_keeps_paid_or_manual_orders(): void
    {
        $store = $this->createStore();
        $user = User::create([
            'store_id' => $store->id,
            'name' => 'Lojista',
            'login' => 'lojista_delivery',
            'email' => 'delivery@teste.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $pendingOrder = Order::withoutGlobalScopes()->create([
            'store_id' => $store->id,
            'code' => '#CP-PENDING',
            'channel' => 'delivery',
            'status' => 'pending',
            'payment_method' => 'credito',
            'subtotal' => 20,
            'total' => 20,
        ]);
        $paidOrder = Order::withoutGlobalScopes()->create([
            'store_id' => $store->id,
            'code' => '#CP-PAID',
            'channel' => 'delivery',
            'status' => 'pending',
            'payment_method' => 'pix',
            'subtotal' => 20,
            'total' => 20,
        ]);
        $cashOrder = Order::withoutGlobalScopes()->create([
            'store_id' => $store->id,
            'code' => '#CP-CASH',
            'channel' => 'delivery',
            'status' => 'pending',
            'payment_method' => 'dinheiro',
            'subtotal' => 20,
            'total' => 20,
        ]);

        PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $pendingOrder->id,
            'channel' => 'delivery',
            'provider' => 'mercadopago',
            'billing_type' => 'CREDIT_CARD',
            'amount' => 20,
            'status' => 'PENDING',
        ]);
        PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $paidOrder->id,
            'channel' => 'delivery',
            'provider' => 'mercadopago',
            'billing_type' => 'PIX',
            'amount' => 20,
            'status' => 'PAID',
        ]);

        $response = $this->actingAs($user)->get('/delivery');

        $response->assertOk()->assertInertia(fn ($page) => $page
            ->component('Delivery/Index')
            ->where('orders', function ($orders) use ($paidOrder, $cashOrder): bool {
                $visibleIds = collect($orders)->pluck('id')->sort()->values()->all();
                $expectedIds = collect([$paidOrder->id, $cashOrder->id])->sort()->values()->all();

                return $visibleIds === $expectedIds;
            })
        );
    }

    public function test_payment_settings_save_cash_preference_and_card_rules(): void
    {
        $store = $this->createStore();
        $user = User::create([
            'store_id' => $store->id,
            'name' => 'Lojista',
            'login' => 'lojista_payments',
            'email' => 'payments@teste.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $response = $this->actingAs($user)->postJson('/configuracoes/pagamentos', [
            'pix_enabled' => true,
            'debit_enabled' => true,
            'credit_enabled' => true,
            'cash_enabled' => false,
            'digital_menu_auto_charge' => false,
            'credit_min_amount' => 15,
            'credit_max_installments' => 6,
            'credit_interest_percent' => 2.5,
        ]);

        $response->assertOk()->assertJson([
            'message' => 'Formas de pagamento do cardápio atualizadas!',
        ]);
        $this->assertDatabaseHas('store_payment_configs', [
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'debit_enabled' => true,
            'credit_enabled' => true,
            'cash_enabled' => false,
            'credit_min_amount' => 15,
            'credit_max_installments' => 6,
            'credit_interest_percent' => 2.5,
        ]);
        $this->assertDatabaseHas('stores', [
            'id' => $store->id,
            'digital_menu_cash_enabled' => false,
        ]);
    }

    public function test_card_auto_charge_uses_public_key_saved_by_mercado_pago_oauth(): void
    {
        $store = $this->createStore();
        $user = User::create([
            'store_id' => $store->id,
            'name' => 'Lojista',
            'login' => 'lojista_oauth_payments',
            'email' => 'oauth-payments@teste.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);
        StorePaymentConfig::create([
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'mp_access_token' => 'oauth-access-token',
            'mp_public_key' => 'APP_USR-oauth-public-key',
            'is_active' => true,
        ]);

        $response = $this->actingAs($user)->postJson('/configuracoes/pagamentos', [
            'pix_enabled' => true,
            'debit_enabled' => true,
            'credit_enabled' => true,
            'cash_enabled' => true,
            'digital_menu_auto_charge' => true,
            'credit_min_amount' => 5,
            'credit_max_installments' => 6,
            'credit_interest_percent' => 0,
        ]);

        $response->assertOk();
        $this->assertDatabaseHas('store_payment_configs', [
            'store_id' => $store->id,
            'provider' => 'mercadopago',
            'digital_menu_auto_charge' => true,
            'mp_public_key' => 'APP_USR-oauth-public-key',
        ]);
    }

    public function test_payment_settings_reject_card_auto_charge_without_a_connected_merchant_account(): void
    {
        $store = $this->createStore();
        $user = User::create([
            'store_id' => $store->id,
            'name' => 'Lojista',
            'login' => 'lojista_unconnected',
            'email' => 'unconnected@teste.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'is_active' => true,
        ]);

        $response = $this->actingAs($user)->postJson('/configuracoes/pagamentos', [
            'pix_enabled' => true,
            'debit_enabled' => true,
            'credit_enabled' => true,
            'cash_enabled' => true,
            'digital_menu_auto_charge' => true,
            'credit_min_amount' => 5,
            'credit_max_installments' => 6,
            'credit_interest_percent' => 0,
        ]);

        $response->assertUnprocessable()->assertJsonPath(
            'message',
            'Conecte o Mercado Pago antes de ativar a cobrança automática de cartões.'
        );
        $this->assertDatabaseMissing('store_payment_configs', [
            'store_id' => $store->id,
            'provider' => 'mercadopago',
        ]);
    }
}
