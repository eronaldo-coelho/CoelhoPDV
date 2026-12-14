<?php

namespace App\Http\Controllers\Payments;

use App\Http\Controllers\Controller;
use App\Models\StorePaymentConfig;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;

class MercadoPagoOAuthController extends Controller
{
    public function connect(Request $request): RedirectResponse
    {
        $storeId = $request->user()->store_id;
        $clientId = (string) config('services.mercadopago.client_id');
        $redirectUri = (string) config('services.mercadopago.redirect_uri');

        if ($clientId === '') {
            return redirect()->route('settings.payments')
                ->with('error', 'MP_CLIENT_ID não configurado no servidor.');
        }

        $state = Crypt::encryptString(json_encode([
            'store_id' => $storeId,
            'ts' => now()->timestamp,
        ]));

        $query = http_build_query([
            'client_id' => $clientId,
            'response_type' => 'code',
            'platform_id' => 'mp',
            'scope' => 'read write offline_access',
            'state' => $state,
            'redirect_uri' => $redirectUri,
        ]);

        return redirect()->away("https://auth.mercadopago.com.br/authorization?{$query}");
    }

    public function callback(Request $request): RedirectResponse
    {
        if ($request->filled('error') || ! $request->filled('code') || ! $request->filled('state')) {
            return redirect()->route('settings.payments')
                ->with('error', 'Autorização do Mercado Pago cancelada ou não concluída.');
        }

        try {
            $payload = json_decode(Crypt::decryptString((string) $request->query('state')), true);
            $storeId = (int) ($payload['store_id'] ?? 0);
            $ts = (int) ($payload['ts'] ?? 0);

            if ($storeId <= 0 || (now()->timestamp - $ts) > 1800) {
                throw new \RuntimeException('State expirado ou inválido.');
            }
        } catch (\Throwable) {
            return redirect()->route('settings.payments')
                ->with('error', 'Sessão de autorização inválida ou expirada. Tente novamente.');
        }

        $response = Http::asForm()
            ->timeout(15)
            ->post('https://api.mercadopago.com/oauth/token', [
                'client_id' => config('services.mercadopago.client_id'),
                'client_secret' => config('services.mercadopago.client_secret'),
                'grant_type' => 'authorization_code',
                'code' => $request->query('code'),
                'redirect_uri' => config('services.mercadopago.redirect_uri'),
            ]);

        if (! $response->successful()) {
            return redirect()->route('settings.payments')
                ->with('error', 'Não foi possível obter o token do Mercado Pago.');
        }

        $data = $response->json();

        // Desativa outros provedores para manter apenas 1 provedor ativo por loja
        StorePaymentConfig::where('store_id', $storeId)
            ->where('provider', '!=', 'mercadopago')
            ->update(['is_active' => false]);

        StorePaymentConfig::updateOrCreate(
            ['store_id' => $storeId, 'provider' => 'mercadopago'],
            [
                'mp_user_id' => isset($data['user_id']) ? (string) $data['user_id'] : null,
                'mp_public_key' => isset($data['public_key']) ? (string) $data['public_key'] : null,
                'mp_access_token' => $data['access_token'],
                'mp_refresh_token' => $data['refresh_token'] ?? null,
                'mp_token_expires_at' => now()->addSeconds((int) ($data['expires_in'] ?? 15552000)),
                'is_active' => true,
            ]
        );

        return redirect()->route('settings.payments')
            ->with('success', 'Mercado Pago conectado com sucesso! Pix automático ativado.');
    }
}
