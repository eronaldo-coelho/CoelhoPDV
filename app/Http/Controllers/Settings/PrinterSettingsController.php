<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\StorePrinterConfig;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PrinterSettingsController extends Controller
{
    /**
     * Lista as impressoras térmicas configuradas para a loja.
     */
    public function index(Request $request): Response
    {
        $store = $request->user()->store;

        $config = StorePrinterConfig::where('store_id', $store->id)->first();

        return Inertia::render('Settings/Printers', [
            'store' => $store,
            'config' => $config ? [
                'id' => $config->id,
                'pdv_printer' => $config->pdv_printer,
                'delivery_printer' => $config->delivery_printer,
                'kitchen_printer' => $config->kitchen_printer,
                'paper_width' => $config->paper_width,
                'certificate_configured' => $this->hasCertificate($config),
            ] : null,
        ]);
    }

    /**
     * Salva (ou atualiza) a configuração de impressoras térmicas da loja.
     */
    public function update(Request $request): RedirectResponse
    {
        $store = $request->user()->store;

        $data = $request->validate([
            'pdv_printer' => ['nullable', 'string', 'max:100'],
            'delivery_printer' => ['nullable', 'string', 'max:100'],
            'kitchen_printer' => ['nullable', 'string', 'max:100'],
            'paper_width' => ['required', 'string', 'in:58mm,80mm'],
            'certificate' => ['nullable', 'file', 'max:2048', 'extensions:pem,crt,cer,txt'],
            'private_key' => ['nullable', 'file', 'max:2048', 'extensions:pem,key'],
        ]);

        $certificateFile = $request->file('certificate');
        $privateKeyFile = $request->file('private_key');

        if (($certificateFile === null) !== ($privateKeyFile === null)) {
            throw ValidationException::withMessages([
                'certificate' => 'Envie o certificado e a chave privada correspondente juntos.',
                'private_key' => 'Envie o certificado e a chave privada correspondente juntos.',
            ]);
        }

        $config = StorePrinterConfig::firstOrNew(['store_id' => $store->id]);

        if ($certificateFile !== null && $privateKeyFile !== null) {
            $certificateContents = $certificateFile->get();
            $privateKeyContents = $privateKeyFile->get();
            $certificate = @openssl_x509_read($certificateContents);
            $privateKey = @openssl_pkey_get_private($privateKeyContents);

            if ($certificate === false) {
                throw ValidationException::withMessages([
                    'certificate' => 'O arquivo enviado não contém um certificado digital válido.',
                ]);
            }

            if ($privateKey === false || ! openssl_x509_check_private_key($certificate, $privateKey)) {
                throw ValidationException::withMessages([
                    'private_key' => 'A chave privada é inválida ou não corresponde ao certificado enviado.',
                ]);
            }

            if (! openssl_x509_export($certificate, $certificateContents)
                || ! openssl_pkey_export($privateKey, $privateKeyContents)) {
                throw ValidationException::withMessages([
                    'certificate' => 'Não foi possível normalizar o certificado para o formato PEM.',
                ]);
            }

            $directory = 'printer-certificates/'.$store->id;
            $certificatePath = $directory.'/certificate.pem';
            $privateKeyPath = $directory.'/private-key.enc';
            $disk = Storage::disk('local');

            if (! $disk->put($certificatePath, $certificateContents)
                || ! $disk->put($privateKeyPath, Crypt::encryptString($privateKeyContents))) {
                throw new \RuntimeException('Não foi possível salvar os arquivos do certificado.');
            }

            $config->certificate_path = $certificatePath;
            $config->private_key_path = $privateKeyPath;
        }

        $config->fill([
            'pdv_printer' => $data['pdv_printer'] ?? null,
            'delivery_printer' => $data['delivery_printer'] ?? null,
            'kitchen_printer' => $data['kitchen_printer'] ?? null,
            'paper_width' => $data['paper_width'],
        ]);
        $config->save();

        return back()->with('success', 'Impressoras térmicas salvas com sucesso!');
    }

    public function certificate(Request $request): HttpResponse
    {
        $config = StorePrinterConfig::where('store_id', $request->user()->store_id)->firstOrFail();
        abort_unless($this->hasCertificate($config), 404);

        return response($this->readCertificate($config), 200, [
            'Content-Type' => 'text/plain; charset=utf-8',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    public function sign(Request $request): HttpResponse
    {
        $validated = $request->validate([
            'request' => ['required', 'string', 'max:10000'],
        ]);

        $config = StorePrinterConfig::where('store_id', $request->user()->store_id)->firstOrFail();
        abort_unless($config->private_key_path && Storage::disk('local')->exists($config->private_key_path), 404);

        try {
            $privateKeyContents = Crypt::decryptString(Storage::disk('local')->get($config->private_key_path));
        } catch (DecryptException) {
            abort(500, 'A chave privada armazenada não pôde ser aberta. Envie os arquivos novamente.');
        }

        $privateKey = @openssl_pkey_get_private($privateKeyContents);

        if ($privateKey === false || ! openssl_sign($validated['request'], $signature, $privateKey, OPENSSL_ALGO_SHA512)) {
            abort(500, 'Não foi possível assinar a solicitação de impressão.');
        }

        return response(base64_encode($signature), 200, [
            'Content-Type' => 'text/plain; charset=utf-8',
            'Cache-Control' => 'no-store, private',
        ]);
    }

    private function hasCertificate(StorePrinterConfig $config): bool
    {
        $disk = Storage::disk('local');

        return $config->certificate_path !== null
            && $config->private_key_path !== null
            && $disk->exists($config->certificate_path)
            && $disk->exists($config->private_key_path);
    }

    private function readCertificate(StorePrinterConfig $config): string
    {
        $certificate = Storage::disk('local')->get($config->certificate_path);
        $certificate = trim(str_replace("\r\n", "\n", preg_replace('/^\\xEF\\xBB\\xBF/', '', $certificate) ?? $certificate));

        abort_unless(str_contains($certificate, 'BEGIN CERTIFICATE'), 500, 'O certificado armazenado não está em formato PEM válido.');

        return $certificate;
    }
}
