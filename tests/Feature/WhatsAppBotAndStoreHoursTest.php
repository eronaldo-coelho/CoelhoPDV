<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use App\Services\DigitalMenuResolver;
use App\Services\WhatsAppBotService;
use App\Services\WhatsAppService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Mockery;
use Tests\TestCase;

class WhatsAppBotAndStoreHoursTest extends TestCase
{
    use RefreshDatabase;

    private function createStoreAndUser(): array
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000190',
            'legal_name' => 'Loja Teste LTDA',
            'trade_name' => 'Loja Teste',
            'is_active' => true,
        ]);

        $user = User::create([
            'name' => 'Admin Teste',
            'login' => 'admin_teste',
            'email' => 'admin@teste.com',
            'password' => bcrypt('password'),
            'store_id' => $store->id,
            'role' => 'admin',
            'is_active' => true,
        ]);

        return [$store, $user];
    }

    public function test_whatsapp_bot_only_receives_store_details_not_products_freight_or_order_data(): void
    {
        [$store] = $this->createStoreAndUser();
        $store->update(['address' => 'Rua Central, 10']);

        Product::create([
            'store_id' => $store->id,
            'name' => 'Produto Delivery',
            'price' => 25.00,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        Product::create([
            'store_id' => $store->id,
            'name' => 'Produto Ambos',
            'price' => 15.00,
            'is_active' => true,
            'channel' => 'both',
        ]);

        Product::create([
            'store_id' => $store->id,
            'name' => 'Produto So PDV',
            'price' => 99.00,
            'is_active' => true,
            'channel' => 'pos_only',
        ]);

        $customer = Customer::create([
            'store_id' => $store->id,
            'name' => 'João Silva',
            'phone' => '11999998888',
        ]);

        $order = Order::create([
            'store_id' => $store->id,
            'code' => 'DEL-0042',
            'customer_id' => $customer->id,
            'channel' => 'delivery',
            'status' => 'preparing',
            'payment_method' => 'pix',
            'subtotal' => 25.00,
            'discount' => 0,
            'delivery_fee' => 5.00,
            'total' => 30.00,
        ]);

        OrderItem::create([
            'order_id' => $order->id,
            'product_name' => 'Produto Delivery',
            'quantity' => 1,
            'unit_price' => 25.00,
            'total_price' => 25.00,
        ]);

        config(['services.groq.api_key' => 'test-key']);

        $capturedSystemPrompt = '';
        Http::fake([
            'https://api.groq.com/*' => function ($request) use (&$capturedSystemPrompt) {
                $messages = $request->data()['messages'] ?? [];
                $capturedSystemPrompt = $messages[0]['content'] ?? '';

                return Http::response([
                    'choices' => [
                        ['message' => ['content' => 'O endereço da loja é Rua Central, 10.']],
                    ],
                ], 200);
            },
        ]);

        $bot = app(WhatsAppBotService::class);
        $reply = $bot->generateReply($store, 'Qual é o endereço da loja?', '5511999998888@s.whatsapp.net');

        $this->assertSame('O endereço da loja é Rua Central, 10.', $reply);
        $this->assertStringNotContainsString('Produto Delivery', $capturedSystemPrompt);
        $this->assertStringNotContainsString('Produto Ambos', $capturedSystemPrompt);
        $this->assertStringNotContainsString('Produto So PDV', $capturedSystemPrompt);
        $this->assertStringNotContainsString('DEL-0042', $capturedSystemPrompt);
        $this->assertStringNotContainsString('Em preparo', $capturedSystemPrompt);
        $this->assertStringNotContainsString('Taxas de entrega configuradas', $capturedSystemPrompt);
        $this->assertStringNotContainsString('R$ 25,00', $capturedSystemPrompt);
        $this->assertStringContainsString('Endereço: Rua Central, 10', $capturedSystemPrompt);
        $this->assertStringContainsString('Cardápio digital: https://'.DigitalMenuResolver::baseDomain().'/loja/'.$store->digital_menu_slug, $capturedSystemPrompt);
        $this->assertStringContainsString('Horários de funcionamento:', $capturedSystemPrompt);
    }

    public function test_whatsapp_connection_session_is_scoped_to_store_for_users_without_email(): void
    {
        [$firstStore, $firstUser] = $this->createStoreAndUser();

        $secondStore = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '98765432000190',
            'legal_name' => 'Outra Loja LTDA',
            'trade_name' => 'Outra Loja',
            'is_active' => true,
        ]);
        $secondUser = User::create([
            'name' => 'Operador sem e-mail',
            'login' => 'operador_sem_email',
            'email' => null,
            'password' => bcrypt('password'),
            'store_id' => $secondStore->id,
            'role' => 'admin',
            'is_active' => true,
        ]);

        $sessionKeys = [];
        $whatsApp = Mockery::mock(WhatsAppService::class);
        $whatsApp->shouldReceive('getStatus')
            ->twice()
            ->andReturnUsing(function (string $sessionKey) use (&$sessionKeys): array {
                $sessionKeys[] = $sessionKey;

                return [
                    'status' => 'disconnected',
                    'qr' => null,
                    'phone' => null,
                    'service_online' => true,
                ];
            });
        $this->app->instance(WhatsAppService::class, $whatsApp);

        $this->actingAs($firstUser)->getJson('/whatsapp/status')->assertOk();
        $this->actingAs($secondUser)->getJson('/whatsapp/status')->assertOk();

        $this->assertSame([
            WhatsAppService::sessionKeyForStore($firstStore->id),
            WhatsAppService::sessionKeyForStore($secondStore->id),
        ], $sessionKeys);
    }

    public function test_delivery_status_notification_uses_the_order_store_whatsapp_session(): void
    {
        [$store] = $this->createStoreAndUser();
        $customer = Customer::create([
            'store_id' => $store->id,
            'name' => 'Cliente Delivery',
            'phone' => '11999998888',
        ]);
        $order = Order::create([
            'store_id' => $store->id,
            'code' => 'DEL-STORE-KEY',
            'customer_id' => $customer->id,
            'channel' => 'delivery',
            'status' => 'preparing',
            'payment_method' => 'pix',
            'subtotal' => 25.00,
            'discount' => 0,
            'delivery_fee' => 5.00,
            'total' => 30.00,
        ]);

        Http::fake(['*' => Http::response(['success' => true], 200)]);

        app(WhatsAppService::class)->sendOrderStatusNotification($order, 'preparing');

        Http::assertSent(fn (HttpRequest $request): bool => str_ends_with($request->url(), '/send-message')
            && $request['sessionKey'] === WhatsAppService::sessionKeyForStore($store->id));
    }

    public function test_store_opening_hours_save_correctly_with_form_data_string_booleans(): void
    {
        [$store, $user] = $this->createStoreAndUser();

        $response = $this->actingAs($user)->post('/configuracoes', [
            'document_type' => 'cnpj',
            'document_number' => '12345678000190',
            'legal_name' => 'Loja Teste LTDA',
            'trade_name' => 'Loja Teste',
            'enforce_opening_hours' => 'true',
            'opening_hours' => [
                'mon' => [
                    'open' => 'true',
                    'intervals' => [
                        ['start' => '09:00', 'end' => '18:30'],
                    ],
                ],
                'sun' => [
                    'open' => 'false',
                    'intervals' => [
                        ['start' => '10:00', 'end' => '14:00'],
                    ],
                ],
            ],
        ]);

        $response->assertSessionHasNoErrors();
        $response->assertSessionHas('success');

        $store->refresh();
        $this->assertTrue($store->enforce_opening_hours);
        $this->assertTrue($store->opening_hours['mon']['open']);
        $this->assertSame('09:00', $store->opening_hours['mon']['intervals'][0]['start']);
        $this->assertSame('18:30', $store->opening_hours['mon']['intervals'][0]['end']);
        $this->assertFalse($store->opening_hours['sun']['open']);
    }

    public function test_whatsapp_bot_receives_live_brasilia_context_and_rejects_a_false_open_claim(): void
    {
        [$store] = $this->createStoreAndUser();
        $store->update([
            'enforce_opening_hours' => false,
            'opening_hours' => [
                'mon' => ['open' => false, 'intervals' => []],
            ],
        ]);
        $this->travelTo(Carbon::parse('2026-12-14 12:00:00', 'America/Sao_Paulo'));
        $this->assertTrue($store->isOpenNow());
        $this->assertFalse($store->isWithinOpeningHours());
        config(['services.groq.api_key' => 'test-key']);
        $capturedSystemPrompt = '';
        Http::fake([
            'https://api.groq.com/*' => function ($request) use (&$capturedSystemPrompt) {
                $capturedSystemPrompt = $request->data()['messages'][0]['content'] ?? '';

                return Http::response([
                    'choices' => [
                        ['message' => ['content' => 'A loja está aberta neste momento, pode fazer o pedido.']],
                    ],
                ], 200);
            },
        ]);

        $reply = app(WhatsAppBotService::class)->generateReply($store, 'A loja está aberta?', '5511999998888-fechada');

        $this->assertStringContainsString('segunda-feira, 14/12/2026 às 12:00 (horário de Brasília)', $capturedSystemPrompt);
        $this->assertStringContainsString('Data do mês: 14/12/2026 (dia 14)', $capturedSystemPrompt);
        $this->assertStringContainsString('Dia da semana atual: segunda-feira', $capturedSystemPrompt);
        $this->assertStringContainsString('Hora atual: 12:00', $capturedSystemPrompt);
        $this->assertStringContainsString('- Segunda-feira: Fechado', $capturedSystemPrompt);
        $this->assertStringContainsString('a loja está fechada', mb_strtolower($reply));
        $this->assertStringNotContainsString('a loja está aberta', mb_strtolower($reply));
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('customers', 0);
    }

    public function test_whatsapp_bot_treats_the_gap_between_opening_intervals_as_closed(): void
    {
        [$store] = $this->createStoreAndUser();
        $store->update([
            'enforce_opening_hours' => false,
            'opening_hours' => [
                'mon' => [
                    'open' => true,
                    'intervals' => [
                        ['start' => '09:00', 'end' => '12:00'],
                        ['start' => '14:00', 'end' => '18:00'],
                    ],
                ],
            ],
        ]);
        $this->travelTo(Carbon::parse('2026-12-14 13:00:00', 'America/Sao_Paulo'));
        config(['services.groq.api_key' => 'test-key']);
        $capturedSystemPrompt = '';
        Http::fake([
            'https://api.groq.com/*' => function ($request) use (&$capturedSystemPrompt) {
                $capturedSystemPrompt = $request->data()['messages'][0]['content'] ?? '';

                return Http::response([
                    'choices' => [
                        ['message' => ['content' => 'A loja está fechada agora e volta a abrir às 14:00.']],
                    ],
                ], 200);
            },
        ]);

        $reply = app(WhatsAppBotService::class)->generateReply($store, 'A loja está aberta?', '5511999998888-intervalo');

        $this->assertStringContainsString('segunda-feira, 14/12/2026 às 13:00 (horário de Brasília)', $capturedSystemPrompt);
        $this->assertStringContainsString('- Segunda-feira: 09:00 às 12:00, 14:00 às 18:00', $capturedSystemPrompt);
        $this->assertStringContainsString('volta a abrir às 14:00', mb_strtolower($reply));
        $this->assertStringNotContainsString('a loja está aberta', mb_strtolower($reply));
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_whatsapp_bot_redirects_order_and_freight_requests_to_the_menu_without_creating_orders(): void
    {
        [$store] = $this->createStoreAndUser();
        Http::fake();

        $reply = app(WhatsAppBotService::class)->generateReply($store, 'Quero fazer um pedido', '5511999998888-pedido');
        $freightReply = app(WhatsAppBotService::class)->generateReply($store, 'Qual o valor do frete?', '5511999998888-frete');

        $menuUrl = 'https://'.DigitalMenuResolver::baseDomain().'/loja/'.$store->digital_menu_slug;
        $this->assertStringContainsString($menuUrl, $reply);
        $this->assertStringContainsString($menuUrl, $freightReply);
        Http::assertNothingSent();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('customers', 0);
    }
}
