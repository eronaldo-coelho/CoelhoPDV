<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class CatalogImportExportTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_template_downloads_and_import_upserts_with_a_store_category(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));

        $this->get('/estoque/produtos/modelo.csv')
            ->assertDownload('modelo-produtos.csv')
            ->assertStreamedContent("\xEF\xBB\xBFSKU;\"Código de barras\";Nome;Categoria;Descrição;Preço;\"Preço de custo\";Estoque;\"Estoque mínimo\";Unidade;\"Controlar estoque\";Ativo;PDV;Delivery\n");

        $content = implode("\n", [
            'SKU;Código de barras;Nome;Categoria;Descrição;Preço;Preço de custo;Estoque;Estoque mínimo;Unidade;Controlar estoque;Ativo;Canal',
            'CAF-001;7891234567890;Café especial;Bebidas;Torra média;12,50;5,00;8;2;UN;sim;sim;ambos',
        ]);
        $file = UploadedFile::fake()->createWithContent('produtos.csv', $content);

        $this->from('/estoque')->post('/estoque/produtos/importar', ['file' => $file])
            ->assertRedirect('/estoque')
            ->assertSessionHas('success');

        $product = Product::where('sku', 'CAF-001')->firstOrFail();
        $category = Category::where('name', 'Bebidas')->firstOrFail();
        $this->assertSame($category->id, $product->category_id);
        $this->assertSame(12.5, (float) $product->price);
        $this->assertSame(8, $product->stock_quantity);
        $this->assertDatabaseHas('stock_movements', [
            'product_id' => $product->id,
            'reason' => 'Importação de produtos CSV',
            'new_stock' => 8,
        ]);

        $updatedFile = UploadedFile::fake()->createWithContent('produtos.csv', str_replace('12,50', '13,90', $content));
        $this->from('/estoque')->post('/estoque/produtos/importar', ['file' => $updatedFile])->assertSessionHas('success');
        $this->assertSame(1, Product::where('sku', 'CAF-001')->count());
        $this->assertSame(13.9, (float) $product->fresh()->price);
    }

    public function test_product_import_maps_pdv_and_delivery_flags_and_defaults_blank_flags_to_yes(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));
        $file = UploadedFile::fake()->createWithContent('produtos.csv', implode("\n", [
            'SKU;Nome;Preço;PDV;Delivery',
            'PDV-ONLY;Produto PDV;10,00;Sim;Não',
            'DEFAULT-CHANNELS;Produto padrão;12,00;;',
        ]));

        $this->from('/estoque')->post('/estoque/produtos/importar', ['file' => $file])
            ->assertRedirect('/estoque')
            ->assertSessionHas('success');

        $this->assertSame('pos_only', Product::where('sku', 'PDV-ONLY')->firstOrFail()->channel);
        $this->assertSame('both', Product::where('sku', 'DEFAULT-CHANNELS')->firstOrFail()->channel);
    }

    public function test_product_import_rejects_rows_with_both_sales_channels_disabled(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));
        $file = UploadedFile::fake()->createWithContent('produtos.csv', "SKU;Nome;Preço;PDV;Delivery\nNO-CHANNEL;Produto sem canal;10,00;Não;Não");

        $this->from('/estoque')->post('/estoque/produtos/importar', ['file' => $file])
            ->assertRedirect('/estoque')
            ->assertSessionHas('error');

        $this->assertDatabaseMissing('products', ['sku' => 'NO-CHANNEL']);
    }

    public function test_product_export_includes_explicit_pdv_and_delivery_values(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));
        Product::create([
            'name' => 'Produto',
            'sku' => 'EXP-001',
            'price' => 10,
            'channel' => 'pos_only',
        ]);

        $this->get('/estoque/produtos/exportar.csv')
            ->assertDownload('produtos.csv')
            ->assertStreamedContent("\xEF\xBB\xBFSKU;\"Código de barras\";Nome;Categoria;Descrição;Preço;\"Preço de custo\";Estoque;\"Estoque mínimo\";Unidade;\"Controlar estoque\";Ativo;PDV;Delivery\nEXP-001;;Produto;;;10,00;0,00;0;5;un;sim;sim;sim;não\n");
    }

    public function test_product_import_reports_invalid_rows_and_does_not_create_them(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));
        $file = UploadedFile::fake()->createWithContent('produtos.csv', "SKU;Nome;Preço\nBAD-001;;10,00");

        $this->from('/estoque')->post('/estoque/produtos/importar', ['file' => $file])
            ->assertRedirect('/estoque')
            ->assertSessionHas('error');

        $this->assertDatabaseMissing('products', ['sku' => 'BAD-001']);
    }

    public function test_customer_template_and_export_include_the_primary_address(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));
        $customer = Customer::create([
            'name' => 'Joana Lima',
            'first_name' => 'Joana',
            'last_name' => 'Lima',
            'phone' => '(11) 99999-1234',
            'is_active' => true,
        ]);
        CustomerAddress::create([
            'customer_id' => $customer->id,
            'label' => 'Casa',
            'postal_code' => '01001-000',
            'state' => 'SP',
            'city' => 'São Paulo',
            'neighborhood' => 'Sé',
            'street' => 'Praça da Sé',
            'number' => '1',
            'is_primary' => true,
        ]);

        $this->get('/crm/clientes/modelo.csv')->assertDownload('modelo-clientes.csv');
        $this->get('/crm/clientes/exportar.csv')->assertDownload('clientes.csv');
    }

    public function test_customer_import_creates_profile_and_primary_address(): void
    {
        $store = $this->createStore();
        $this->actingAs(User::factory()->create(['store_id' => $store->id, 'login' => 'catalog-owner', 'role' => 'admin']));
        $file = UploadedFile::fake()->createWithContent('clientes.csv', implode("\n", [
            'Nome;Telefone;E-mail;CEP;Estado;Cidade;Bairro;Rua;Número;Complemento;Referência;Etiqueta do endereço;Endereço principal;Ativo',
            'Maria Oliveira;(11) 98888-1111;maria@example.com;01001-000;SP;São Paulo;Centro;Rua Azul;25;Casa 2;Portão azul;Casa;sim;sim',
            'Maria Oliveira;11988881111;maria@example.com;01002-000;SP;São Paulo;Jardins;Rua Verde;80;;Portaria;Trabalho;não;sim',
        ]));

        $this->from('/crm')->post('/crm/clientes/importar', ['file' => $file])
            ->assertRedirect('/crm')
            ->assertSessionHas('success');

        $customer = Customer::where('email', 'maria@example.com')->firstOrFail();
        $this->assertSame('Maria', $customer->first_name);
        $this->assertSame('Oliveira', $customer->last_name);
        $this->assertSame(2, $customer->addresses()->count());
        $this->assertDatabaseHas('customer_addresses', [
            'customer_id' => $customer->id,
            'postal_code' => '01001-000',
            'street' => 'Rua Azul',
            'is_primary' => true,
        ]);
        $this->assertDatabaseHas('customer_addresses', [
            'customer_id' => $customer->id,
            'street' => 'Rua Verde',
            'is_primary' => false,
        ]);
    }

    private function createStore(): Store
    {
        return Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja de Teste Ltda',
            'trade_name' => 'Loja de Teste',
        ]);
    }
}
