<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\ComplementImage;
use App\Models\MenuImportJob;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MenuImportTest extends TestCase
{
    use RefreshDatabase;

    public function test_store_can_enqueue_a_menu_import_and_only_read_jobs_from_its_store(): void
    {
        $store = $this->createStore('12345678000199');
        $user = User::factory()->create(['store_id' => $store->id, 'login' => 'menu-import-owner', 'role' => 'admin']);
        $this->actingAs($user);

        $response = $this->postJson('/estoque/importar-cardapio', [
            'url' => 'https://menu.example.com/cardapio',
            'include_complements' => false,
        ])->assertAccepted()->assertJsonPath('job.status', 'queued');

        $jobId = $response->json('job.id');
        $this->assertDatabaseHas('menu_import_jobs', [
            'id' => $jobId,
            'store_id' => $store->id,
            'user_id' => $user->id,
            'include_complements' => false,
        ]);
        $this->getJson('/estoque/importar-cardapio/'.$jobId)->assertOk()->assertJsonPath('job.stage', 'queued');

        $otherStore = $this->createStore('98765432000199');
        $this->actingAs(User::factory()->create(['store_id' => $otherStore->id, 'login' => 'other-menu-owner', 'role' => 'admin']))
            ->getJson('/estoque/importar-cardapio/'.$jobId)
            ->assertNotFound();
    }

    public function test_worker_token_is_required_and_only_one_queued_job_is_claimed(): void
    {
        $store = $this->createStore('12345678000199');
        $user = User::factory()->create(['store_id' => $store->id, 'login' => 'menu-worker-owner', 'role' => 'admin']);
        $this->actingAs($user);
        $this->postJson('/estoque/importar-cardapio', ['url' => 'https://menu.example.com'])->assertAccepted();

        $this->getJson('/api/internal/menu-import/claim')->assertUnauthorized();
        config(['services.menu_import.worker_token' => 'test-worker-secret']);

        $this->withHeader('X-Menu-Worker-Token', 'wrong-secret')
            ->getJson('/api/internal/menu-import/claim')
            ->assertUnauthorized();

        $claim = $this->withHeader('X-Menu-Worker-Token', 'test-worker-secret')
            ->getJson('/api/internal/menu-import/claim')
            ->assertOk()
            ->assertJsonPath('job.include_complements', true);

        $jobId = $claim->json('job.id');
        $this->assertDatabaseHas('menu_import_jobs', ['id' => $jobId, 'status' => 'processing', 'stage' => 'fetching']);
        $this->withHeader('X-Menu-Worker-Token', 'test-worker-secret')
            ->getJson('/api/internal/menu-import/claim')
            ->assertOk()
            ->assertJsonPath('job', null);
    }

    public function test_worker_imports_products_promotional_prices_categories_and_complements(): void
    {
        $store = $this->createStore('12345678000199');
        $user = User::factory()->create(['store_id' => $store->id, 'login' => 'menu-complete-owner', 'role' => 'admin']);
        $this->actingAs($user);
        $jobResponse = $this->postJson('/estoque/importar-cardapio', ['url' => 'https://menu.example.com'])->assertAccepted();
        $jobId = $jobResponse->json('job.id');
        config(['services.menu_import.worker_token' => 'test-worker-secret']);

        $this->withHeader('X-Menu-Worker-Token', 'test-worker-secret')
            ->getJson('/api/internal/menu-import/claim')->assertOk();
        Storage::fake('public');
        $job = MenuImportJob::findOrFail($jobId);
        $sharedPath = 'menu-import-staging/'.$job->uuid.'/shared.webp';
        $productPath = 'menu-import-staging/'.$job->uuid.'/product-second.webp';
        $optionPath = 'menu-import-staging/'.$job->uuid.'/option-second.webp';
        Storage::disk('public')->put($sharedPath, 'webp-image');
        Storage::disk('public')->put($productPath, 'webp-image');
        Storage::disk('public')->put($optionPath, 'webp-image');
        $job->assets()->createMany([
            ['owner_type' => 'product', 'owner_ref' => 'prod-1', 'sort_order' => 0, 'path' => $sharedPath],
            ['owner_type' => 'product', 'owner_ref' => 'prod-1', 'sort_order' => 1, 'path' => $productPath],
            ['owner_type' => 'option', 'owner_ref' => 'option-1', 'sort_order' => 0, 'path' => $sharedPath],
            ['owner_type' => 'option', 'owner_ref' => 'option-1', 'sort_order' => 1, 'path' => $optionPath],
        ]);

        $this->withHeader('X-Menu-Worker-Token', 'test-worker-secret')
            ->postJson('/api/internal/menu-import/'.$jobId.'/complete', [
                'catalog' => [
                    'categories' => [['ref' => 'cat-1', 'name' => 'Bebidas']],
                    'products' => [[
                        'ref' => 'prod-1',
                        'category_ref' => 'cat-1',
                        'name' => 'Suco natural',
                        'description' => 'Feito na hora',
                        'price' => 12.9,
                        'promotional_price' => 10.9,
                        'groups' => [[
                            'ref' => 'group-1',
                            'name' => 'Tamanho',
                            'min' => 1,
                            'max' => 2,
                            'options' => [['ref' => 'option-1', 'name' => 'Grande', 'price' => 3.5]],
                        ]],
                    ]],
                ],
            ])->assertOk()->assertJsonPath('summary.products', 1)->assertJsonPath('summary.options', 1);

        $product = Product::where('store_id', $store->id)->where('name', 'Suco natural')->firstOrFail();
        $this->assertSame(12.9, (float) $product->price);
        $this->assertSame(10.9, (float) $product->promotional_price);
        $this->assertFalse($product->track_stock);
        $this->assertSame('Bebidas', Category::where('store_id', $store->id)->whereKey($product->category_id)->value('name'));
        $this->assertDatabaseHas('complement_group_product', ['product_id' => $product->id]);
        $this->assertDatabaseHas('complements', [
            'store_id' => $store->id,
            'name' => 'Grande',
            'price' => 3.5,
        ]);
        $this->assertSame(2, ProductImage::where('product_id', $product->id)->count());
        $this->assertSame(2, ComplementImage::count());
        $this->assertSame(0, ProductImage::where('product_id', $product->id)->orderBy('sort_order')->firstOrFail()->sort_order);
        $productImagePath = ProductImage::where('product_id', $product->id)->orderBy('sort_order')->value('image_path');
        $complementImagePath = ComplementImage::orderBy('sort_order')->firstOrFail()->image_path;
        Storage::disk('public')->assertExists($productImagePath);
        Storage::disk('public')->assertExists($complementImagePath);
        $this->assertNotSame($productImagePath, $complementImagePath);
        $this->assertSame('completed', MenuImportJob::findOrFail($jobId)->status);
    }

    public function test_menu_import_rejects_non_http_urls(): void
    {
        $store = $this->createStore('12345678000199');
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'menu-invalid-owner', 'role' => 'admin']))
            ->postJson('/estoque/importar-cardapio', ['url' => 'file:///etc/passwd'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('url');
    }

    public function test_menu_import_submission_limit_is_per_user_and_allows_a_short_retry(): void
    {
        $store = $this->createStore('12345678000199');
        $user = User::factory()->create(['store_id' => $store->id, 'login' => 'menu-rate-owner', 'role' => 'admin']);
        $payload = ['url' => 'https://menu.example.com/cardapio'];

        $this->actingAs($user)->postJson('/estoque/importar-cardapio', $payload)->assertAccepted();
        $this->postJson('/estoque/importar-cardapio', $payload)->assertAccepted();
        $this->postJson('/estoque/importar-cardapio', $payload)->assertStatus(429);

        $otherUser = User::factory()->create(['store_id' => $store->id, 'login' => 'menu-rate-other', 'role' => 'admin']);
        $this->actingAs($otherUser)->postJson('/estoque/importar-cardapio', $payload)->assertAccepted();
    }

    private function createStore(string $documentNumber): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => $documentNumber,
            'legal_name' => 'Loja de Teste Ltda',
            'trade_name' => 'Loja de Teste',
        ]);
    }
}
