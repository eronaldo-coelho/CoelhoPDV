<?php

namespace App\Services;

use App\Models\NfeDocument;
use App\Models\Order;
use App\Models\StoreFiscalConfig;
use Illuminate\Support\Facades\Storage;
use NFePHP\Common\Certificate;
use NFePHP\Common\Standardize;
use NFePHP\Common\UFList;
use NFePHP\DA\NFe\Danfce;
use NFePHP\NFe\Complements;
use NFePHP\NFe\Make;
use NFePHP\NFe\Tools;
use RuntimeException;
use Throwable;

class NfeService
{
    protected StoreFiscalConfig $config;

    protected Tools $tools;

    public function __construct(StoreFiscalConfig $config, ?Tools $tools = null)
    {
        $this->config = $config;
        $this->tools = $tools ?? $this->buildTools();
    }

    protected function buildTools(): Tools
    {
        $certificatePath = $this->config->certificate_path;
        $certificateDisk = Storage::disk('local');
        $legacyCertificateDisk = Storage::disk('public');

        if (! $certificateDisk->exists($certificatePath) && $legacyCertificateDisk->exists($certificatePath)) {
            $certificateDisk->put($certificatePath, $legacyCertificateDisk->get($certificatePath));
            $legacyCertificateDisk->delete($certificatePath);
        }

        $pass = $this->config->certificate_password ?? '';
        $certificateContents = $certificateDisk->get($certificatePath);

        if (! is_string($certificateContents)) {
            throw new RuntimeException('Não foi possível ler o arquivo do certificado A1 salvo no servidor.');
        }

        $cert = Certificate::readPfx($certificateContents, $pass);
        $configuredCnpj = preg_replace('/\D/', '', (string) $this->config->cnpj);
        $certificateCnpj = preg_replace('/\D/', '', (string) ($cert->getCnpj() ?? ''));

        if ($certificateCnpj === '') {
            throw new RuntimeException('O certificado A1 não contém o OID de CNPJ. Use um certificado e-CNPJ A1 emitido para a loja; certificado e-CPF não pode emitir NFC-e para a empresa.');
        }

        if ($certificateCnpj !== $configuredCnpj) {
            throw new RuntimeException('O CNPJ do certificado A1 não corresponde ao CNPJ informado nas configurações fiscais da loja.');
        }

        $configuration = [
            'tpAmb' => $this->config->getTpAmb(),
            'razaosocial' => $this->config->store?->legal_name ?? 'Loja',
            'cnpj' => preg_replace('/\D/', '', $this->config->cnpj ?? ''),
            'siglaUF' => $this->config->uf,
            'schemes' => 'PL_009_V4',
            'versao' => '4.00',
            'CSC' => $this->config->csc,
            'CSCid' => $this->config->csc_id,
        ];

        return new Tools(
            json_encode($configuration, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            $cert,
        );
    }

    public function emitir(Order $order, string $receiptType = 'cupom_fiscal'): NfeDocument
    {
        $store = $order->store;
        $numero = (int) $this->config->last_nfe_number + 1;
        $xml = $this->montarXml($order, $numero);
        $xmlAssinado = $this->assinarXml($xml);
        $this->config->update(['last_nfe_number' => $numero]);
        $retorno = $this->transmitir($xmlAssinado, $numero);

        // Salvar documento
        $nfe = NfeDocument::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'model' => '65',
            'number' => $numero,
            'series' => (string) ($this->config->nfe_serie ?: 1),
            'access_key' => $retorno['chave'] ?? null,
            'protocol' => $retorno['protocolo'] ?? null,
            'status' => $retorno['status'] ?? 'pendente',
            'xml' => $xmlAssinado,
            'xml_authorized' => $retorno['xml'] ?? null,
            'receipt_type' => $receiptType,
            'total' => (float) $order->total,
            'error_message' => $retorno['erro'] ?? null,
        ]);

        if (! empty($retorno['pdf_path'])) {
            $nfe->update(['pdf_path' => $retorno['pdf_path']]);
        }

        return $nfe;
    }

    public function montarXml(Order $order, int $numero): string
    {
        $order->loadMissing(['store', 'customer', 'items.product.tax']);
        $store = $order->store;
        $issuerAddress = [
            'issuer_street' => $this->config->issuer_street,
            'issuer_number' => $this->config->issuer_number,
            'issuer_neighborhood' => $this->config->issuer_neighborhood,
            'issuer_city' => $this->config->issuer_city,
            'issuer_postal_code' => $this->config->issuer_postal_code,
            'municipio_code' => $this->config->municipio_code,
        ];
        $missingAddress = array_keys(array_filter($issuerAddress, fn ($value): bool => blank($value)));

        if ($missingAddress !== []) {
            throw new RuntimeException('Complete o endereço fiscal do emitente e o código IBGE nas configurações fiscais antes de emitir NFC-e.');
        }

        if (blank($this->config->csc) || blank($this->config->csc_id)) {
            throw new RuntimeException('Informe o CSC e o ID do CSC da SEFAZ nas configurações fiscais antes de emitir NFC-e.');
        }

        if ($order->items->isEmpty()) {
            throw new RuntimeException('O pedido não possui itens para emissão da NFC-e.');
        }

        $make = new Make;
        $make->tagEmit((object) [
            'CNPJ' => preg_replace('/\D/', '', $this->config->cnpj ?? ''),
            'IE' => $this->config->ie,
            'IM' => $this->config->im,
            'xFant' => $store?->trade_name,
            'xNome' => $store?->legal_name,
            'CRT' => $this->config->crt,
        ]);
        $make->tagenderEmit((object) [
            'xLgr' => $this->config->issuer_street,
            'nro' => $this->config->issuer_number,
            'xCpl' => $this->config->issuer_complement,
            'xBairro' => $this->config->issuer_neighborhood,
            'cMun' => preg_replace('/\D/', '', $this->config->municipio_code),
            'xMun' => $this->config->issuer_city,
            'UF' => strtoupper($this->config->uf),
            'CEP' => preg_replace('/\D/', '', $this->config->issuer_postal_code),
            'cPais' => '1058',
            'xPais' => 'Brasil',
            'fone' => preg_replace('/\D/', '', $store?->phone ?? ''),
        ]);

        $customerDocument = preg_replace('/\D/', '', $order->customer?->document ?? '');
        if (in_array(strlen($customerDocument), [11, 14], true)) {
            $destination = [
                'xNome' => $order->customer?->name,
                'indIEDest' => '9',
                'email' => $order->customer?->email,
            ];
            $destination[strlen($customerDocument) === 14 ? 'CNPJ' : 'CPF'] = $customerDocument;
            $make->tagDest((object) $destination);
        }

        $make->tagide((object) [
            'cUF' => UFList::getCodeByUF(strtoupper($this->config->uf)),
            'natOp' => 'VENDA DE MERCADORIA',
            'mod' => '65',
            'serie' => $this->config->nfe_serie ?: 1,
            'nNF' => $numero,
            'dhEmi' => now()->format('Y-m-d\TH:i:sP'),
            'tpNF' => '1',
            'idDest' => '1',
            'cMunFG' => preg_replace('/\D/', '', $this->config->municipio_code),
            'tpImp' => '4',
            'tpEmis' => '1',
            'tpAmb' => $this->config->getTpAmb(),
            'finNFe' => '1',
            'indFinal' => '1',
            'indPres' => $order->channel === 'delivery' ? '4' : '1',
            'procEmi' => '0',
            'verProc' => 'CoelhoPDV',
        ]);

        $lineValues = $order->items->map(fn ($item): float => round((float) $item->unit_price * (int) $item->quantity, 2))->values();
        $subtotal = (float) $lineValues->sum();
        $discount = min((float) $order->discount, $subtotal);
        $discountAssigned = 0.0;
        $icmsBaseTotal = 0.0;
        $icmsTotal = 0.0;
        $pisTotal = 0.0;
        $cofinsTotal = 0.0;

        foreach ($order->items->values() as $index => $item) {
            $product = $item->product;
            if (! $product) {
                throw new RuntimeException("O produto do item {$item->product_name} não está mais cadastrado.");
            }

            $tax = $product->tax;
            $ncm = preg_replace('/\D/', '', (string) ($tax?->ncm ?? ''));
            $cfopValue = filled($tax?->cfop) ? $tax->cfop : $this->config->default_cfop;
            $cfop = preg_replace('/\D/', '', (string) $cfopValue);
            $origin = (string) ($tax?->origem ?? $this->config->default_origem);
            $csosn = (string) ($tax?->csosn_icms ?? $this->config->default_csosn_icms);
            $cstIcms = (string) ($tax?->cst_icms ?? $this->config->default_cst_icms);
            $cstPis = (string) ($tax?->cst_pis ?? $this->config->default_cst_pis);
            $cstCofins = (string) ($tax?->cst_cofins ?? $this->config->default_cst_cofins);

            if (strlen($ncm) !== 8) {
                throw new RuntimeException("O produto {$product->name} está sem NCM válido (8 dígitos). Acesse Estoque > editar produto > Tributação do produto e informe o NCM correto conforme sua contabilidade.");
            }

            if (strlen($cfop) !== 4) {
                throw new RuntimeException("O produto {$product->name} está sem CFOP válido (4 dígitos). Informe o CFOP correto na tributação do produto ou nas configurações fiscais da loja.");
            }

            $lineGross = $lineValues[$index];
            $lineDiscount = $index === $lineValues->count() - 1
                ? round($discount - $discountAssigned, 2)
                : ($subtotal > 0 ? round($discount * $lineGross / $subtotal, 2) : 0.0);
            $discountAssigned += $lineDiscount;
            $taxableValue = max(0, round($lineGross - $lineDiscount, 2));
            $quantity = (float) $item->quantity;
            $unitPrice = (float) $item->unit_price;
            $lineNumber = $index + 1;
            $extraCharge = $index === $lineValues->count() - 1 ? (float) $order->delivery_fee : 0.0;

            $make->tagprod((object) [
                'item' => $lineNumber,
                'cProd' => $product->sku ?: (string) $product->id,
                'cEAN' => $product->barcode ?: 'SEM GTIN',
                'xProd' => $item->product_name,
                'NCM' => $ncm,
                'CFOP' => $cfop,
                'uCom' => strtoupper($product->unit ?: 'UN'),
                'qCom' => $quantity,
                'vUnCom' => $unitPrice,
                'vProd' => $lineGross,
                'cEANTrib' => $product->barcode ?: 'SEM GTIN',
                'uTrib' => strtoupper($product->unit ?: 'UN'),
                'qTrib' => $quantity,
                'vUnTrib' => $unitPrice,
                'vDesc' => $lineDiscount > 0 ? $lineDiscount : null,
                'vOutro' => $extraCharge > 0 ? $extraCharge : null,
                'indTot' => 1,
            ]);

            if ($this->config->crt === 1) {
                if (! in_array($csosn, ['102', '103', '300', '400'], true)) {
                    throw new RuntimeException("O CSOSN {$csosn} do produto {$product->name} não é suportado por esta emissão. Revise a classificação fiscal com seu contador.");
                }

                $make->tagICMSSN((object) [
                    'item' => $lineNumber,
                    'orig' => $origin,
                    'CSOSN' => $csosn,
                ]);
            } elseif ($cstIcms === '00') {
                $icmsRate = (float) ($tax?->aliquota_icms ?? $this->config->default_aliquota_icms);
                if ($icmsRate <= 0) {
                    throw new RuntimeException("Informe a alíquota ICMS do produto {$product->name}.");
                }
                $icmsValue = round($taxableValue * $icmsRate / 100, 2);
                $icmsBaseTotal += $taxableValue;
                $icmsTotal += $icmsValue;

                $make->tagICMS((object) [
                    'item' => $lineNumber,
                    'orig' => $origin,
                    'CST' => '00',
                    'modBC' => '3',
                    'vBC' => $taxableValue,
                    'pICMS' => $icmsRate,
                    'vICMS' => $icmsValue,
                ]);
            } elseif ($this->config->crt === 3 && in_array($cstIcms, ['40', '41', '50'], true)) {
                $make->tagICMS((object) [
                    'item' => $lineNumber,
                    'orig' => $origin,
                    'CST' => $cstIcms,
                ]);
            } else {
                throw new RuntimeException("O CST/CSOSN ICMS {$cstIcms}/{$csosn} do produto {$product->name} ainda não está mapeado. Revise a classificação com seu contador.");
            }

            $pisRate = (float) ($tax?->aliquota_pis ?? $this->config->default_aliquota_pis);
            $cofinsRate = (float) ($tax?->aliquota_cofins ?? $this->config->default_aliquota_cofins);
            $pisValue = 0.0;
            $cofinsValue = 0.0;

            if (in_array($cstPis, ['01', '02'], true)) {
                if ($pisRate <= 0) {
                    throw new RuntimeException("Informe a alíquota PIS do produto {$product->name}.");
                }
                $pisValue = round($taxableValue * $pisRate / 100, 2);
                $make->tagPIS((object) [
                    'item' => $lineNumber,
                    'CST' => $cstPis,
                    'vBC' => $taxableValue,
                    'pPIS' => $pisRate,
                    'vPIS' => $pisValue,
                ]);
            } elseif (in_array($cstPis, ['04', '05', '06', '07', '08', '09'], true)) {
                $make->tagPIS((object) ['item' => $lineNumber, 'CST' => $cstPis]);
            } else {
                throw new RuntimeException("O CST PIS {$cstPis} do produto {$product->name} não está mapeado nesta emissão.");
            }

            if (in_array($cstCofins, ['01', '02'], true)) {
                if ($cofinsRate <= 0) {
                    throw new RuntimeException("Informe a alíquota COFINS do produto {$product->name}.");
                }
                $cofinsValue = round($taxableValue * $cofinsRate / 100, 2);
                $make->tagCOFINS((object) [
                    'item' => $lineNumber,
                    'CST' => $cstCofins,
                    'vBC' => $taxableValue,
                    'pCOFINS' => $cofinsRate,
                    'vCOFINS' => $cofinsValue,
                ]);
            } elseif (in_array($cstCofins, ['04', '05', '06', '07', '08', '09'], true)) {
                $make->tagCOFINS((object) ['item' => $lineNumber, 'CST' => $cstCofins]);
            } else {
                throw new RuntimeException("O CST COFINS {$cstCofins} do produto {$product->name} não está mapeado nesta emissão.");
            }

            $pisTotal += $pisValue;
            $cofinsTotal += $cofinsValue;
            $make->tagimposto((object) ['item' => $lineNumber, 'vTotTrib' => 0]);
        }

        $paymentCode = match ($order->payment_method) {
            'dinheiro' => '01',
            'pix' => '17',
            'credito' => '03',
            'debito' => '04',
            default => '99',
        };
        $make->tagdetPag((object) [
            'indPag' => '0',
            'tPag' => $paymentCode,
            'xPag' => $paymentCode === '99' ? 'Outros' : null,
            'vPag' => (float) ($order->amount_paid ?: $order->total),
        ]);
        $make->tagpag((object) ['vTroco' => (float) $order->change_amount]);
        $make->tagtransp((object) ['modFrete' => '9']);
        $make->tagICMSTot((object) [
            'vBC' => $icmsBaseTotal,
            'vICMS' => $icmsTotal,
            'vICMSDeson' => 0,
            'vBCST' => 0,
            'vST' => 0,
            'vProd' => $subtotal,
            'vFrete' => 0,
            'vSeg' => 0,
            'vDesc' => $discount,
            'vII' => 0,
            'vIPI' => 0,
            'vPIS' => $pisTotal,
            'vCOFINS' => $cofinsTotal,
            'vOutro' => (float) $order->delivery_fee,
            'vNF' => (float) $order->total,
            'vIPIDevol' => 0,
            'vTotTrib' => 0,
        ]);
        $make->taginfNFe((object) ['versao' => '4.00']);

        $xml = $make->montaNFe();
        $errors = $make->errors;
        if ($errors !== []) {
            throw new RuntimeException('Não foi possível montar o XML da NFC-e: '.implode(' ', $errors));
        }

        return $xml;
    }

    public function assinarXml(string $xml): string
    {
        $this->tools->model(65);

        return $this->tools->signNFe($xml);
    }

    protected function transmitir(string $xmlAssinado, int $numero): array
    {
        try {
            $responseXml = $this->tools->sefazEnviaLote(
                [$xmlAssinado],
                str_pad((string) $numero, 15, '0', STR_PAD_LEFT),
                1,
            );
            $response = (new Standardize($responseXml))->toStd();
            $protocolInfo = data_get($response, 'protNFe.infProt') ?? data_get($response, 'protNFe.0.infProt');
            $statusCode = (string) (data_get($protocolInfo, 'cStat') ?? data_get($response, 'cStat') ?? '');
            $reason = (string) (data_get($protocolInfo, 'xMotivo') ?? data_get($response, 'xMotivo') ?? 'Retorno da SEFAZ sem motivo informado.');

            if (! in_array($statusCode, ['100', '150'], true)) {
                return [
                    'chave' => data_get($protocolInfo, 'chNFe'),
                    'protocolo' => data_get($protocolInfo, 'nProt'),
                    'status' => 'erro',
                    'erro' => "SEFAZ {$statusCode}: {$reason}",
                    'xml' => $xmlAssinado,
                    'pdf_path' => null,
                ];
            }

            $xmlAuthorized = Complements::toAuthorize($xmlAssinado, $responseXml);
            $accessKey = (string) data_get($protocolInfo, 'chNFe');
            $pdfPath = null;

            try {
                $pdfContent = (new Danfce($xmlAuthorized, $this->tools))->render();
                $pdfPath = 'nfe_pdfs/nfce_'.$accessKey.'.pdf';
                Storage::disk('public')->put($pdfPath, $pdfContent);
            } catch (Throwable) {
                // A autorização não deve ser revertida por falha na geração do PDF.
            }

            return [
                'chave' => $accessKey,
                'protocolo' => data_get($protocolInfo, 'nProt'),
                'status' => 'autorizada',
                'erro' => null,
                'xml' => $xmlAuthorized,
                'pdf_path' => $pdfPath,
            ];
        } catch (Throwable $exception) {
            return [
                'chave' => null,
                'protocolo' => null,
                'status' => 'erro',
                'erro' => $exception->getMessage(),
                'xml' => $xmlAssinado,
                'pdf_path' => null,
            ];
        }
    }

    public function gerarPdf(string $xmlAutorizado): ?string
    {
        try {
            $danfce = new Danfce($xmlAutorizado, $this->tools);
            $pdfContent = $danfce->render();
            $path = 'nfe_pdfs/danfce_'.now()->format('YmdHis').'.pdf';
            Storage::disk('public')->put($path, $pdfContent);

            return $path;
        } catch (Throwable) {
            return null;
        }
    }
}
