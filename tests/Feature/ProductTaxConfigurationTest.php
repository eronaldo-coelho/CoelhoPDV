<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProductTaxConfigurationTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_tax_codes_and_rates_are_saved_and_loaded_for_editing(): void
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
            'trade_name' => 'Loja Fiscal Teste',
        ]);
        $this->actingAs(User::factory()->create(['store_id' => $store->id]));

        $this->post('/estoque/products', [
            'name' => 'Produto tributado',
            'sku' => 'TAX-001',
            'price' => '10.00',
            'tax' => [
                'ncm' => '22021000',
                'cfop' => '5102',
                'origem' => '0',
                'cst_icms' => '',
                'csosn_icms' => '102',
                'aliquota_icms' => '0.00',
                'cst_pis' => '01',
                'aliquota_pis' => '1.65',
                'cst_cofins' => '01',
                'aliquota_cofins' => '7.60',
                'aliquota_iss' => '',
            ],
        ])->assertRedirect();

        $product = Product::where('sku', 'TAX-001')->firstOrFail();

        $this->assertSame('22021000', $product->tax->ncm);
        $this->assertSame('5102', $product->tax->cfop);
        $this->assertSame('102', $product->tax->csosn_icms);
        $this->assertSame('01', $product->tax->cst_pis);
        $this->assertSame('1.65', $product->tax->aliquota_pis);
        $this->assertSame('01', $product->tax->cst_cofins);
        $this->assertSame('7.60', $product->tax->aliquota_cofins);

        $this->get("/estoque/produtos/{$product->id}/editar")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Inventory/EditProduct')
                ->where('product.tax.cst_cofins', '01')
                ->where('product.tax.aliquota_cofins', '7.60'));
    }

    public function test_product_creation_rejects_an_invalid_ncm(): void
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
            'trade_name' => 'Loja Fiscal Teste',
        ]);
        $this->actingAs(User::factory()->create(['store_id' => $store->id]));

        $this->from('/estoque/produtos/criar')->post('/estoque/products', [
            'name' => 'Produto com NCM inválido',
            'sku' => 'TAX-INVALID',
            'price' => '10.00',
            'tax' => ['ncm' => '123'],
        ])->assertSessionHasErrors(['tax.ncm']);

        $this->assertDatabaseMissing('products', ['sku' => 'TAX-INVALID']);
    }
}
