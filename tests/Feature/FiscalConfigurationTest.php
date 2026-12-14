<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\ProductTax;
use App\Models\Store;
use App\Models\StoreFiscalConfig;
use App\Models\User;
use App\Services\NfeService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use NFePHP\Common\Certificate;
use NFePHP\NFe\Tools;
use Tests\TestCase;

class FiscalConfigurationTest extends TestCase
{
    use RefreshDatabase;

    public function test_formatted_cnpj_and_homologation_environment_are_saved(): void
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
            'trade_name' => 'Loja Fiscal Teste',
        ]);
        $this->actingAs(User::factory()->create(['store_id' => $store->id]));

        $this->post('/configuracoes/fiscal', [
            'cnpj' => '68.528.268/0001-34',
            'ie' => '123456789',
            'crt' => 1,
            'uf' => 'PE',
            'environment' => 'homologacao',
            'csc' => 'codigo-seguranca',
            'csc_id' => '123',
        ])->assertRedirect();

        $this->assertDatabaseHas('store_fiscal_configs', [
            'store_id' => $store->id,
            'cnpj' => '68528268000134',
            'environment' => 'homologacao',
        ]);
    }

    public function test_uploaded_certificate_is_saved_on_the_private_disk_with_an_encrypted_password(): void
    {
        Storage::fake('local');
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
        ]);
        $this->actingAs(User::factory()->create(['store_id' => $store->id]));

        $this->post('/configuracoes/fiscal', [
            'cnpj' => '68528268000134',
            'ie' => '123456789',
            'crt' => 1,
            'uf' => 'PE',
            'environment' => 'homologacao',
            'certificate' => UploadedFile::fake()->createWithContent('loja.pfx', $this->createPkcs12Certificate('senha-certificado')),
            'certificate_password' => 'senha-certificado',
        ])->assertRedirect();

        $config = StoreFiscalConfig::where('store_id', $store->id)->firstOrFail();

        $this->assertNotNull($config->certificate_path);
        Storage::disk('local')->assertExists($config->certificate_path);
        $this->assertSame('senha-certificado', $config->certificate_password);
        $this->assertNotSame('senha-certificado', $config->certificate_password_encrypted);
    }

    public function test_certificate_upload_rejects_a_truncated_pkcs12_file(): void
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
        ]);
        $this->actingAs(User::factory()->create(['store_id' => $store->id]));

        $this->from('/configuracoes/fiscal')->post('/configuracoes/fiscal', [
            'cnpj' => '68528268000134',
            'ie' => '123456789',
            'crt' => 1,
            'uf' => 'PE',
            'environment' => 'homologacao',
            'certificate' => UploadedFile::fake()->createWithContent('arquivo.pfx', "\x30\x82\x00\x01"),
            'certificate_password' => 'senha-certificado',
        ])->assertSessionHasErrors([
            'certificate' => 'Não foi possível validar o certificado A1. Confira se o arquivo está íntegro e se a senha está correta.',
        ]);

        $this->assertDatabaseMissing('store_fiscal_configs', ['store_id' => $store->id]);
    }

    public function test_nfe_service_rejects_a_certificate_without_the_issuer_cnpj_oid(): void
    {
        Storage::fake('local');
        $certificateContents = $this->createPkcs12Certificate('senha-certificado');
        Storage::disk('local')->put('certificates/valid.pfx', $certificateContents);
        $config = StoreFiscalConfig::create([
            'store_id' => Store::create([
                'document_type' => 'cnpj',
                'document_number' => '12345678000199',
                'legal_name' => 'Loja Fiscal Teste Ltda',
            ])->id,
            'cnpj' => '12345678000199',
            'ie' => '123456789',
            'crt' => 1,
            'uf' => 'PE',
            'environment' => 'homologacao',
            'certificate_path' => 'certificates/valid.pfx',
            'nfe_model' => '65',
        ]);
        $config->certificate_password = 'senha-certificado';
        $config->save();

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('O certificado A1 não contém o OID de CNPJ. Use um certificado e-CNPJ A1 emitido para a loja; certificado e-CPF não pode emitir NFC-e para a empresa.');

        new NfeService($config);
    }

    public function test_nfe_service_builds_xml_with_the_installed_nfephp_api(): void
    {
        Storage::fake('local');
        $certificateContents = $this->createPkcs12Certificate('senha-certificado');
        Storage::disk('local')->put('certificates/valid.pfx', $certificateContents);
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
            'trade_name' => 'Loja Fiscal Teste',
        ]);
        $config = StoreFiscalConfig::create([
            'store_id' => $store->id,
            'cnpj' => '12345678000199',
            'ie' => '123456789',
            'crt' => 1,
            'uf' => 'PE',
            'municipio_code' => '2611606',
            'issuer_street' => 'Rua de Teste',
            'issuer_number' => '100',
            'issuer_neighborhood' => 'Centro',
            'issuer_city' => 'Recife',
            'issuer_postal_code' => '50000000',
            'certificate_path' => 'certificates/valid.pfx',
            'csc' => 'csc-de-teste',
            'csc_id' => '1',
            'environment' => 'homologacao',
            'nfe_model' => '65',
            'default_cfop' => '5102',
            'default_origem' => '0',
            'default_csosn_icms' => '102',
            'default_cst_pis' => '07',
            'default_cst_cofins' => '07',
        ]);
        $config->certificate_password = 'senha-certificado';
        $config->save();
        $product = Product::create([
            'name' => 'Produto de Teste',
            'sku' => 'TESTE-01',
            'price' => 10,
            'unit' => 'un',
            'is_active' => true,
        ]);
        ProductTax::create([
            'store_id' => $store->id,
            'product_id' => $product->id,
            'ncm' => '12345678',
            'cfop' => '5102',
            'origem' => '0',
            'csosn_icms' => '102',
            'cst_pis' => '07',
            'cst_cofins' => '07',
        ]);
        $order = Order::create([
            'store_id' => $store->id,
            'code' => 'PED-XML-1',
            'channel' => 'pdv',
            'status' => 'completed',
            'payment_method' => 'pix',
            'subtotal' => 10,
            'total' => 10,
        ]);
        $order->items()->create([
            'product_id' => $product->id,
            'product_name' => $product->name,
            'quantity' => 1,
            'unit_price' => 10,
            'total_price' => 10,
        ]);

        $tools = new Tools(json_encode([
            'tpAmb' => 2,
            'razaosocial' => $store->legal_name,
            'cnpj' => $config->cnpj,
            'siglaUF' => 'PE',
            'schemes' => 'PL_009_V4',
            'versao' => '4.00',
            'CSC' => 'csc-de-teste',
            'CSCid' => '1',
        ], JSON_THROW_ON_ERROR), Certificate::readPfx($certificateContents, 'senha-certificado'));
        $service = new NfeService($config, $tools);
        $xml = $service->montarXml($order, 1);
        $signedXml = $service->assinarXml($xml);

        $this->assertStringContainsString('<mod>65</mod>', $xml);
        $this->assertStringContainsString('<CSOSN>102</CSOSN>', $xml);
        $this->assertStringContainsString('<tPag>17</tPag>', $xml);
        $this->assertStringContainsString('NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL', $xml);
        $this->assertStringContainsString('<Signature', $signedXml);

        $document = new \DOMDocument;
        $document->loadXML($xml);
        $xpath = new \DOMXPath($document);
        $xpath->registerNamespace('nfe', 'http://www.portalfiscal.inf.br/nfe');
        $this->assertSame(0, $xpath->query('/nfe:NFe/nfe:infNFe/nfe:det/nfe:prod/nfe:vDesc')->length);
        $this->assertSame(0, $xpath->query('/nfe:NFe/nfe:infNFe/nfe:det/nfe:prod/nfe:vOutro')->length);

        $order->update(['discount' => 1, 'delivery_fee' => 1]);
        $xmlWithNonzeroAmounts = $service->montarXml($order->fresh(), 2);
        $signedXmlWithNonzeroAmounts = $service->assinarXml($xmlWithNonzeroAmounts);

        $this->assertStringContainsString('<vDesc>1.00</vDesc>', $signedXmlWithNonzeroAmounts);
        $this->assertStringContainsString('<vOutro>1.00</vOutro>', $signedXmlWithNonzeroAmounts);

        ProductTax::where('store_id', $store->id)
            ->where('product_id', $product->id)
            ->update(['ncm' => null]);

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('O produto Produto de Teste está sem NCM válido (8 dígitos). Acesse Estoque > editar produto > Tributação do produto e informe o NCM correto conforme sua contabilidade.');

        $service->montarXml($order->fresh(), 2);
    }

    private function createPkcs12Certificate(string $password): string
    {
        $privateKey = openssl_pkey_new([
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
            'private_key_bits' => 2048,
        ]);
        $this->assertNotFalse($privateKey);

        $certificateRequest = openssl_csr_new(['commonName' => 'Fiscal Test'], $privateKey);
        $this->assertNotFalse($certificateRequest);

        $certificate = openssl_csr_sign($certificateRequest, null, $privateKey, 1);
        $this->assertNotFalse($certificate);

        $exported = openssl_pkcs12_export($certificate, $contents, $privateKey, $password);
        $this->assertTrue($exported);

        return $contents;
    }

    public function test_fiscal_settings_reject_a_cnpj_with_the_wrong_number_of_digits(): void
    {
        $store = Store::create([
            'document_type' => 'cnpj',
            'document_number' => '12345678000199',
            'legal_name' => 'Loja Fiscal Teste Ltda',
            'trade_name' => 'Loja Fiscal Teste',
        ]);
        $this->actingAs(User::factory()->create(['store_id' => $store->id]));

        $this->from('/configuracoes/fiscal')->post('/configuracoes/fiscal', [
            'cnpj' => '12.345',
            'ie' => '123456789',
            'crt' => 1,
            'uf' => 'PE',
            'environment' => 'homologacao',
        ])->assertSessionHasErrors(['cnpj']);

        $this->assertDatabaseMissing('store_fiscal_configs', ['store_id' => $store->id]);
    }
}
