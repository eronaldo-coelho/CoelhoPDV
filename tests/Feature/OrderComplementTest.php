<?php

namespace Tests\Feature;

use App\Models\Complement;
use App\Models\ComplementGroup;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderComplementTest extends TestCase
{
    use RefreshDatabase;

    public function test_delivery_order_is_rejected_when_a_required_complement_is_missing(): void
    {
        $store = Store::create([
            'document_number' => '12345678000199',
            'legal_name' => 'Loja de Teste',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Hambúrguer',
            'sku' => 'HAMB-REQ',
            'price' => 20,
            'track_stock' => false,
        ]);
        $group = ComplementGroup::create([
            'store_id' => $store->id,
            'name' => 'Ponto da carne',
            'is_required' => true,
            'min_choices' => 1,
            'max_choices' => 1,
        ]);
        $complement = Complement::create([
            'store_id' => $store->id,
            'complement_group_id' => $group->id,
            'name' => 'Ao ponto',
            'price' => 0,
        ]);
        $product->complementGroups()->attach($group->id, [
            'is_required' => true,
            'min_choices' => 1,
            'max_choices' => 1,
        ]);

        $response = $this->actingAs($user)->post('/delivery/orders', [
            'payment_method' => 'pix',
            'delivery_address' => 'Rua de Teste, 10',
            'items' => [
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ]);

        $response->assertSessionHasErrors('items.0.complements');
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_delivery_order_uses_saved_complement_price_and_name(): void
    {
        $store = Store::create([
            'document_number' => '98765432000199',
            'legal_name' => 'Loja de Teste',
        ]);
        $user = User::factory()->create(['store_id' => $store->id]);
        $product = Product::create([
            'store_id' => $store->id,
            'name' => 'Hambúrguer',
            'sku' => 'HAMB-PRICE',
            'price' => 20,
            'track_stock' => false,
        ]);
        $group = ComplementGroup::create([
            'store_id' => $store->id,
            'name' => 'Adicionais',
            'is_required' => true,
            'min_choices' => 1,
            'max_choices' => 1,
        ]);
        $complement = Complement::create([
            'store_id' => $store->id,
            'complement_group_id' => $group->id,
            'name' => 'Bacon',
            'price' => 3.5,
        ]);
        $product->complementGroups()->attach($group->id, [
            'is_required' => true,
            'min_choices' => 1,
            'max_choices' => 1,
        ]);

        $response = $this->actingAs($user)->post('/delivery/orders', [
            'payment_method' => 'pix',
            'delivery_address' => 'Rua de Teste, 10',
            'items' => [
                [
                    'product_id' => $product->id,
                    'quantity' => 1,
                    'complements' => [
                        ['id' => $complement->id, 'name' => 'Preço falso', 'price' => 0],
                    ],
                ],
            ],
        ]);

        $response->assertRedirect(route('delivery.index'));
        $order = Order::query()->where('channel', 'delivery')->firstOrFail();
        $item = OrderItem::query()->where('order_id', $order->id)->firstOrFail();

        $this->assertSame(23.5, (float) $order->subtotal);
        $this->assertSame('Bacon', $item->complements[0]['name']);
        $this->assertSame(3.5, $item->complements[0]['price']);
    }
}
