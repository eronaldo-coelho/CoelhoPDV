<?php

namespace Tests\Feature;

use App\Models\DigitalMenuBanner;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DigitalMenuBannerTest extends TestCase
{
    use RefreshDatabase;

    private function createStore(string $suffix = 'teste'): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => $suffix === 'teste' ? '12345678000199' : '98765432000199',
            'legal_name' => 'Loja '.$suffix,
            'trade_name' => 'Loja '.$suffix,
            'is_active' => true,
            'digital_menu_enabled' => true,
            'digital_menu_slug' => 'loja-'.$suffix,
        ]);
    }

    private function createUser(Store $store, string $login = 'lojista_teste', string $role = 'admin'): User
    {
        return User::create([
            'store_id' => $store->id,
            'name' => 'Lojista',
            'login' => $login,
            'email' => $login.'@teste.com',
            'password' => Hash::make('password'),
            'role' => $role,
            'is_active' => true,
        ]);
    }

    private function designConfig(): array
    {
        return [
            'width' => 1200,
            'height' => 400,
            'rotation' => 0,
            'fit' => 'cover',
            'background' => '#172554',
            'overlay_opacity' => 0.18,
            'headline' => 'Oferta especial',
            'subtitle' => 'Peça agora',
            'text_color' => '#ffffff',
            'font_size' => 64,
            'text_align' => 'left',
            'text_position' => 'center',
            'cta_label' => 'Confira',
        ];
    }

    private function bannerPayload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Oferta especial',
            'banner' => UploadedFile::fake()->image('banner.png', 1200, 420),
            'source_image' => UploadedFile::fake()->image('original.png', 1200, 420),
            'sort_order' => 0,
            'is_active' => true,
            'action_type' => 'none',
            'target_product_id' => null,
            'target_category_id' => null,
            'target_url' => null,
            'whatsapp_number' => null,
            'phone_number' => null,
            'action_label' => 'Confira',
            'whatsapp_message' => null,
            'display_device' => 'all',
            'starts_at' => null,
            'ends_at' => null,
            'design_config' => $this->designConfig(),
        ], $overrides);
    }

    public function test_unauthenticated_merchant_is_redirected_from_banner_management(): void
    {
        $this->get('/cardapio-digital/banners')->assertRedirect(route('login'));
    }

    public function test_banner_list_art_creator_and_ready_upload_use_separate_pages(): void
    {
        $store = $this->createStore();
        $user = $this->createUser($store);

        $this->actingAs($user)->get('/cardapio-digital/banners')->assertOk()->assertInertia(fn ($page) => $page
            ->component('Settings/DigitalMenuBannersIndex')
        );
        $this->get('/cardapio-digital/banners/criar')->assertOk()->assertInertia(fn ($page) => $page
            ->component('Settings/DigitalMenuBanners')
            ->where('creatorMode', true)
        );
        $this->get('/cardapio-digital/banners/enviar')->assertOk()->assertInertia(fn ($page) => $page
            ->component('Settings/DigitalMenuBannerUpload')
        );
    }

    public function test_merchant_creates_a_banner_and_public_menu_receives_its_action(): void
    {
        Storage::fake('public');
        $store = $this->createStore();
        $user = $this->createUser($store);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Combo da casa',
            'sku' => 'BANNER-COMBO-01',
            'price' => 35,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        $response = $this->actingAs($user)->post('/cardapio-digital/banners', $this->bannerPayload([
            'action_type' => 'product',
            'target_product_id' => $product->id,
        ]));

        $response->assertRedirect();
        $banner = DigitalMenuBanner::withoutGlobalScope('store')->firstOrFail();
        $this->assertDatabaseHas('digital_menu_banners', [
            'id' => $banner->id,
            'store_id' => $store->id,
            'action_type' => 'product',
            'target_product_id' => $product->id,
        ]);
        $store->update(['digital_menu_banner_path' => 'banners/capa-da-loja.jpg']);
        Storage::disk('public')->assertExists($banner->image_path);
        Storage::disk('public')->assertExists($banner->source_image_path);

        $this->get('/loja/loja-teste')->assertOk()->assertInertia(fn ($page) => $page
            ->component('DigitalMenu/Show')
            ->has('banners', 1)
            ->where('store.digital_menu_banner_url', '/storage/banners/capa-da-loja.jpg')
            ->where('banners.0.id', $banner->id)
            ->where('banners.0.action_type', 'product')
            ->where('banners.0.target_product_id', $product->id)
        );
    }

    public function test_banner_management_rejects_products_owned_by_another_store(): void
    {
        Storage::fake('public');
        $store = $this->createStore();
        $otherStore = $this->createStore('outra');
        $user = $this->createUser($store);
        $otherProduct = Product::create([
            'store_id' => $otherStore->id,
            'name' => 'Produto privado',
            'sku' => 'BANNER-OTHER-01',
            'price' => 20,
            'is_active' => true,
            'channel' => 'delivery_only',
        ]);

        $this->actingAs($user)->from('/cardapio-digital/banners')->post('/cardapio-digital/banners', $this->bannerPayload([
            'action_type' => 'product',
            'target_product_id' => $otherProduct->id,
        ]))->assertRedirect('/cardapio-digital/banners')->assertSessionHasErrors('target_product_id');

        $this->assertDatabaseCount('digital_menu_banners', 0);
    }

    public function test_banner_links_reject_non_web_protocols(): void
    {
        Storage::fake('public');
        $store = $this->createStore();
        $user = $this->createUser($store);

        $this->actingAs($user)->from('/cardapio-digital/banners')->post('/cardapio-digital/banners', $this->bannerPayload([
            'action_type' => 'url',
            'target_url' => 'javascript:alert(1)',
        ]))->assertRedirectBackWithErrors([
            'target_url' => 'Informe um link válido começando com http:// ou https://.',
        ]);

        $this->assertDatabaseCount('digital_menu_banners', 0);
    }

    public function test_merchant_can_update_banner_settings_without_replacing_its_artwork(): void
    {
        Storage::fake('public');
        $store = $this->createStore();
        $user = $this->createUser($store);
        Storage::disk('public')->put('digital-menu/banners/saved.png', 'image-data');
        $banner = DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $store->id,
            'title' => 'Título antigo',
            'image_path' => 'digital-menu/banners/saved.png',
            'sort_order' => 0,
            'is_active' => true,
            'action_type' => 'none',
            'display_device' => 'all',
        ]);

        $this->actingAs($user)->put('/cardapio-digital/banners/'.$banner->id, $this->bannerPayload([
            'banner' => null,
            'source_image' => null,
            'title' => 'Título atualizado',
            'action_type' => 'url',
            'target_url' => 'https://loja.example/oferta',
        ]))->assertRedirect();

        $this->assertDatabaseHas('digital_menu_banners', [
            'id' => $banner->id,
            'title' => 'Título atualizado',
            'image_path' => 'digital-menu/banners/saved.png',
            'target_url' => 'https://loja.example/oferta',
        ]);
        Storage::disk('public')->assertExists('digital-menu/banners/saved.png');
    }

    public function test_banner_updates_and_deletes_are_scoped_to_the_current_store(): void
    {
        $store = $this->createStore();
        $otherStore = $this->createStore('outra');
        $user = $this->createUser($store);
        $banner = DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $otherStore->id,
            'title' => 'Privado',
            'image_path' => 'digital-menu/banners/private.png',
            'sort_order' => 0,
            'is_active' => true,
            'action_type' => 'none',
            'display_device' => 'all',
        ]);

        $this->actingAs($user)->put('/cardapio-digital/banners/'.$banner->id, [])->assertNotFound();
        $this->delete('/cardapio-digital/banners/'.$banner->id)->assertNotFound();

        $this->assertDatabaseHas('digital_menu_banners', ['id' => $banner->id, 'store_id' => $otherStore->id]);
    }

    public function test_merchant_can_reorder_all_banners_without_touching_another_store(): void
    {
        $store = $this->createStore();
        $otherStore = $this->createStore('outra');
        $user = $this->createUser($store);
        $first = DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $store->id, 'title' => 'Primeiro', 'image_path' => 'first.png', 'sort_order' => 0,
            'is_active' => true, 'action_type' => 'none', 'display_device' => 'all',
        ]);
        $second = DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $store->id, 'title' => 'Segundo', 'image_path' => 'second.png', 'sort_order' => 1,
            'is_active' => true, 'action_type' => 'none', 'display_device' => 'all',
        ]);
        $other = DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $otherStore->id, 'title' => 'Outra loja', 'image_path' => 'other.png', 'sort_order' => 0,
            'is_active' => true, 'action_type' => 'none', 'display_device' => 'all',
        ]);

        $this->actingAs($user)->patch('/cardapio-digital/banners/ordem', [
            'banner_ids' => [$second->id, $first->id],
        ])->assertRedirect();

        $this->assertDatabaseHas('digital_menu_banners', ['id' => $second->id, 'sort_order' => 0]);
        $this->assertDatabaseHas('digital_menu_banners', ['id' => $first->id, 'sort_order' => 1]);
        $this->assertDatabaseHas('digital_menu_banners', ['id' => $other->id, 'sort_order' => 0]);
    }

    public function test_user_without_store_settings_permission_cannot_manage_banners(): void
    {
        $store = $this->createStore();
        $user = $this->createUser($store, 'operador_teste', 'operator');

        $this->actingAs($user)->get('/cardapio-digital/banners')->assertForbidden();
    }

    public function test_public_menu_hides_inactive_and_not_yet_scheduled_banners(): void
    {
        $store = $this->createStore();
        DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $store->id, 'title' => 'Ativo', 'image_path' => 'active.png', 'sort_order' => 0,
            'is_active' => true, 'action_type' => 'none', 'display_device' => 'all',
        ]);
        DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $store->id, 'title' => 'Pausado', 'image_path' => 'inactive.png', 'sort_order' => 1,
            'is_active' => false, 'action_type' => 'none', 'display_device' => 'all',
        ]);
        DigitalMenuBanner::withoutGlobalScope('store')->create([
            'store_id' => $store->id, 'title' => 'Futuro', 'image_path' => 'future.png', 'sort_order' => 2,
            'is_active' => true, 'action_type' => 'none', 'display_device' => 'all', 'starts_at' => '2099-01-01 00:00:00',
        ]);

        $this->get('/loja/loja-teste')->assertOk()->assertInertia(fn ($page) => $page
            ->has('banners', 1)
            ->where('banners.0.title', 'Ativo')
        );
    }
}
