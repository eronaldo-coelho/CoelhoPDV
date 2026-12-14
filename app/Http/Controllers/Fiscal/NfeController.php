<?php

namespace App\Http\Controllers\Fiscal;

use App\Http\Controllers\Controller;
use App\Models\NfeDocument;
use App\Models\Order;
use App\Models\StoreFiscalConfig;
use App\Services\NfeService;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;
use Throwable;

class NfeController extends Controller
{
    public function configuracao(): Response
    {
        $store = auth()->user()->store;
        $config = StoreFiscalConfig::where('store_id', $store->id)->first();

        return Inertia::render('Settings/Fiscal', [
            'store' => $store,
            'config' => $config,
            'certificateConfigured' => $config?->certificate_path !== null
                && (Storage::disk('local')->exists($config->certificate_path)
                    || Storage::disk('public')->exists($config->certificate_path)),
        ]);
    }

    public function salvarConfiguracao(Request $request): RedirectResponse
    {
        $store = auth()->user()->store;
        $request->merge([
            'cnpj' => preg_replace('/[\s.\/-]+/', '', trim((string) $request->input('cnpj', ''))),
        ]);

        $validated = $request->validate([
            'cnpj' => ['required', 'digits:14'],
            'ie' => ['required', 'string', 'max:20'],
            'crt' => ['required', 'integer', 'in:1,3'],
            'uf' => ['required', 'string', 'size:2'],
            'municipio_code' => ['nullable', 'digits:7'],
            'issuer_street' => ['nullable', 'string', 'max:255'],
            'issuer_number' => ['nullable', 'string', 'max:20'],
            'issuer_complement' => ['nullable', 'string', 'max:255'],
            'issuer_neighborhood' => ['nullable', 'string', 'max:120'],
            'issuer_city' => ['nullable', 'string', 'max:120'],
            'issuer_postal_code' => ['nullable', 'string', 'max:9'],
            'environment' => ['required', 'string', 'in:homologacao,producao'],
            'certificate' => [
                'nullable',
                'file',
                'extensions:pfx,p12',
                'max:10240',
                function (string $attribute, mixed $value, Closure $fail) use ($request): void {
                    if (! $value instanceof UploadedFile) {
                        return;
                    }

                    $contents = file_get_contents($value->getRealPath());

                    if (! is_string($contents) || ! str_starts_with($contents, "\x30")) {
                        $fail('O arquivo não parece ser um certificado PKCS#12 válido (.pfx ou .p12).');

                        return;
                    }

                    $password = $request->input('certificate_password');

                    if (! is_string($password) || $password === '') {
                        return;
                    }

                    $certificateData = [];

                    if (! openssl_pkcs12_read($contents, $certificateData, $password)) {
                        $fail('Não foi possível validar o certificado A1. Confira se o arquivo está íntegro e se a senha está correta.');
                    }
                },
            ],
            'certificate_password' => [$request->hasFile('certificate') ? 'required' : 'nullable', 'string'],
            'certificate_expires_at' => ['nullable', 'date'],
            'csc' => ['nullable', 'string', 'max:50'],
            'csc_id' => ['nullable', 'string', 'max:50'],
            'nfe_serie' => ['nullable', 'integer', 'min:1', 'max:999'],
            'last_nfe_number' => ['nullable', 'integer', 'min:0'],
            'default_cfop' => ['nullable', 'string', 'max:10'],
            'default_origem' => ['nullable', 'string', 'max:2'],
            'default_csosn_icms' => ['nullable', 'string', 'max:5'],
            'default_cst_icms' => ['nullable', 'string', 'max:5'],
            'default_cst_pis' => ['nullable', 'string', 'max:5'],
            'default_cst_cofins' => ['nullable', 'string', 'max:5'],
            'default_aliquota_icms' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'default_aliquota_pis' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'default_aliquota_cofins' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ], [
            'certificate.file' => 'Selecione um arquivo de certificado A1 válido.',
            'certificate.extensions' => 'O certificado deve ter extensão .pfx ou .p12.',
            'certificate.max' => 'O certificado não pode ultrapassar 10 MB.',
            'certificate_password.required' => 'Informe a senha do certificado ao enviar um novo arquivo.',
        ]);

        $config = StoreFiscalConfig::updateOrCreate(
            ['store_id' => $store->id],
            [
                'cnpj' => $validated['cnpj'],
                'ie' => $validated['ie'],
                'crt' => $validated['crt'],
                'uf' => $validated['uf'],
                'municipio_code' => $validated['municipio_code'] ?? null,
                'issuer_street' => $validated['issuer_street'] ?? null,
                'issuer_number' => $validated['issuer_number'] ?? null,
                'issuer_complement' => $validated['issuer_complement'] ?? null,
                'issuer_neighborhood' => $validated['issuer_neighborhood'] ?? null,
                'issuer_city' => $validated['issuer_city'] ?? null,
                'issuer_postal_code' => $validated['issuer_postal_code'] ?? null,
                'environment' => $validated['environment'],
                'certificate_expires_at' => $validated['certificate_expires_at'] ?? null,
                'csc' => $validated['csc'] ?? null,
                'csc_id' => $validated['csc_id'] ?? null,
                'nfe_model' => '65',
                'nfe_serie' => $validated['nfe_serie'] ?? 1,
                'last_nfe_number' => $validated['last_nfe_number'] ?? 0,
                'default_cfop' => $validated['default_cfop'] ?? '5102',
                'default_origem' => $validated['default_origem'] ?? '0',
                'default_csosn_icms' => $validated['default_csosn_icms'] ?? '102',
                'default_cst_icms' => $validated['default_cst_icms'] ?? '00',
                'default_cst_pis' => $validated['default_cst_pis'] ?? '07',
                'default_cst_cofins' => $validated['default_cst_cofins'] ?? '07',
                'default_aliquota_icms' => $validated['default_aliquota_icms'] ?? 0,
                'default_aliquota_pis' => $validated['default_aliquota_pis'] ?? 0,
                'default_aliquota_cofins' => $validated['default_aliquota_cofins'] ?? 0,
            ]
        );

        if ($request->hasFile('certificate')) {
            $path = $request->file('certificate')->store('certificates', 'local');

            if (! $path) {
                return back()->with('error', 'Não foi possível salvar o certificado. Tente enviá-lo novamente.');
            }

            $config->update(['certificate_path' => $path]);
        }

        if ($validated['certificate_password'] ?? null) {
            $config->certificate_password = $validated['certificate_password'];
            $config->save();
        }

        return back()->with('success', 'Configuração fiscal salva com sucesso!');
    }

    public function emitir(Request $request, Order $order): RedirectResponse
    {
        abort_unless($order->store_id === $request->user()?->store_id, 404);

        $request->merge([
            'receipt_type' => $request->input('receipt_type', 'cupom_fiscal'),
        ]);
        $validated = $request->validate([
            'receipt_type' => ['required', 'in:cupom_fiscal'],
        ]);

        $store = $order->store;
        $config = StoreFiscalConfig::where('store_id', $store->id)->first();

        if (! $config) {
            return back()->with('error', 'Cadastre os dados fiscais da loja antes de emitir NFC-e.');
        }

        if (! $config->certificate_path) {
            return back()->with('error', 'O certificado A1 não consta salvo nas configurações fiscais. Reenvie o arquivo e clique em Salvar Configuração Fiscal.');
        }

        if (! Storage::disk('local')->exists($config->certificate_path)
            && ! Storage::disk('public')->exists($config->certificate_path)) {
            return back()->with('error', 'O certificado está cadastrado, mas o arquivo não foi encontrado no servidor. Reenvie o certificado nas configurações fiscais.');
        }

        try {
            $nfeService = new NfeService($config);
            $nfe = $nfeService->emitir($order, $validated['receipt_type']);

            if ($nfe->status === 'erro') {
                return back()->with('error', 'Erro ao emitir NFC-e: '.($nfe->error_message ?? 'Erro desconhecido'));
            }

            $response = back()->with('success', 'NFC-e emitida com sucesso! Chave: '.($nfe->access_key ?? 'N/A'));

            if ($nfe->pdf_path) {
                $response->with('nfePdfUrl', route('nfe.pdf', $nfe));
            }

            return $response;
        } catch (Throwable $exception) {
            return back()->with('error', 'Erro ao emitir NFC-e: '.$exception->getMessage());
        }
    }

    public function documentos(Order $order): Response
    {
        abort_unless((int) $order->store_id === (int) request()->user()?->store_id, 404);
        $documentos = NfeDocument::where('order_id', $order->id)->latest()->get();

        return Inertia::render('Nfe/Documentos', [
            'order' => $order,
            'documentos' => $documentos,
        ]);
    }

    public function baixarPdf(NfeDocument $nfe)
    {
        abort_unless($nfe->store_id === request()->user()?->store_id, 404);

        if (! $nfe->pdf_path || ! Storage::disk('public')->exists($nfe->pdf_path)) {
            return back()->with('error', 'PDF não encontrado.');
        }

        return Storage::disk('public')->response($nfe->pdf_path, basename($nfe->pdf_path), [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline',
        ]);
    }

    public function arquivo(Request $request): Response
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'string', 'max:30'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $documents = NfeDocument::query()
            ->where('store_id', $request->user()->store_id)
            ->where('model', '65')
            ->select(['id', 'store_id', 'order_id', 'model', 'number', 'series', 'access_key', 'protocol', 'status', 'pdf_path', 'total', 'created_at'])
            ->selectRaw('CASE WHEN xml_authorized IS NOT NULL OR xml IS NOT NULL THEN 1 ELSE 0 END AS has_xml')
            ->with('order:id,code')
            ->when($filters['q'] ?? null, function ($query, string $search): void {
                $query->where(function ($nested) use ($search): void {
                    $nested->where('number', 'like', '%'.$search.'%')
                        ->orWhere('access_key', 'like', '%'.$search.'%')
                        ->orWhereHas('order', fn ($order) => $order->where('code', 'like', '%'.$search.'%'));
                });
            })
            ->when($filters['status'] ?? null, fn ($query, string $status) => $query->where('status', $status))
            ->when($filters['from'] ?? null, fn ($query, string $date) => $query->whereDate('created_at', '>=', $date))
            ->when($filters['to'] ?? null, fn ($query, string $date) => $query->whereDate('created_at', '<=', $date))
            ->orderByDesc('created_at')->orderByDesc('id')->paginate(20)->withQueryString();

        return Inertia::render('Nfe/Archive', ['documents' => $documents, 'filters' => $filters]);
    }

    public function baixarXml(Request $request, NfeDocument $nfe): HttpResponse
    {
        abort_unless((int) $nfe->store_id === (int) $request->user()->store_id && $nfe->model === '65', 404);
        $xml = $nfe->xml_authorized ?: $nfe->xml;

        abort_if(! is_string($xml) || trim($xml) === '', 404, 'XML não disponível para este documento.');

        $filename = 'nfce-'.$nfe->number.'-'.$nfe->id.'.xml';

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
