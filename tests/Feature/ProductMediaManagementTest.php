<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductMediaManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_photos_follow_the_selected_order_and_primary_image(): void
    {
        Storage::fake('public');
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'media-owner', 'role' => 'admin']));
        $firstPhoto = UploadedFile::fake()->image('front.jpg');
        $secondPhoto = UploadedFile::fake()->image('detail.jpg');

        $this->post('/estoque/products', [
            'name' => 'Produto com galeria',
            'sku' => 'MEDIA-001',
            'price' => '19.90',
            'images' => [$firstPhoto, $secondPhoto],
            'image_order' => ['new:0', 'new:1'],
        ])->assertRedirect('/estoque');

        $product = Product::where('sku', 'MEDIA-001')->firstOrFail();
        $images = $product->images()->orderBy('sort_order')->get();
        $this->assertCount(2, $images);
        $this->assertTrue($images[0]->is_primary);
        $this->assertFalse($images[1]->is_primary);
        $this->assertSame($images[0]->image_path, $product->image_path);
        Storage::disk('public')->assertExists($images[0]->image_path);
        Storage::disk('public')->assertExists($images[1]->image_path);

        $this->post('/estoque/products/'.$product->id, [
            'name' => $product->name,
            'price' => $product->price,
            'image_order' => ['existing:'.$images[1]->id],
            'remove_image' => false,
        ])->assertRedirect('/estoque');

        $product->refresh();
        $this->assertSame($images[1]->image_path, $product->image_path);
        $this->assertDatabaseMissing('product_images', ['id' => $images[0]->id]);
        $this->assertDatabaseHas('product_images', [
            'id' => $images[1]->id,
            'is_primary' => true,
            'sort_order' => 0,
        ]);
        Storage::disk('public')->assertMissing($images[0]->image_path);
    }

    public function test_product_video_is_saved_replaced_and_removed(): void
    {
        Storage::fake('public');
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'media-owner', 'role' => 'admin']));

        $this->post('/estoque/products', [
            'name' => 'Produto com vídeo',
            'sku' => 'MEDIA-VIDEO-001',
            'price' => '19.90',
            'video' => UploadedFile::fake()->create('apresentacao.mp4', 100, 'video/mp4'),
        ])->assertRedirect('/estoque');

        $product = Product::where('sku', 'MEDIA-VIDEO-001')->firstOrFail();
        $originalVideoPath = $product->video_path;
        $this->assertNotEmpty($originalVideoPath);
        Storage::disk('public')->assertExists($originalVideoPath);

        $this->post('/estoque/products/'.$product->id, [
            'name' => $product->name,
            'price' => $product->price,
            'video' => UploadedFile::fake()->create('novo-video.mp4', 100, 'video/mp4'),
        ])->assertRedirect('/estoque');

        $product->refresh();
        $replacementVideoPath = $product->video_path;
        $this->assertNotSame($originalVideoPath, $replacementVideoPath);
        Storage::disk('public')->assertExists($replacementVideoPath);
        Storage::disk('public')->assertMissing($originalVideoPath);

        $this->post('/estoque/products/'.$product->id, [
            'name' => $product->name,
            'price' => $product->price,
            'remove_video' => true,
        ])->assertRedirect('/estoque');

        $this->assertNull($product->refresh()->video_path);
        Storage::disk('public')->assertMissing($replacementVideoPath);
    }

    public function test_product_creation_rejects_more_than_five_photos(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'media-owner', 'role' => 'admin']));

        $this->from('/estoque/produtos/criar')->post('/estoque/products', [
            'name' => 'Produto com fotos demais',
            'sku' => 'MEDIA-TOO-MANY',
            'price' => '10.00',
            'images' => array_map(fn (int $index): UploadedFile => UploadedFile::fake()->image("foto-{$index}.jpg"), range(1, 6)),
        ])->assertSessionHasErrors(['images']);

        $this->assertDatabaseMissing('products', ['sku' => 'MEDIA-TOO-MANY']);
    }

    private function createStore(): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja de Mídia Ltda',
            'trade_name' => 'Loja de Mídia',
        ]);
    }
}
