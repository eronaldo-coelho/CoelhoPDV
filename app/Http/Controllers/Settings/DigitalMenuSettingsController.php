<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\StorePaymentConfig;
use App\Services\DigitalMenuResolver;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DigitalMenuSettingsController extends Controller
{
    public function index(Request $request): Response
    {
        $store = $request->user()->store;

        return Inertia::render('Settings/DigitalMenu', [
            'store' => $store,
            'baseDomain' => DigitalMenuResolver::baseDomain(),
            'appUrl' => rtrim((string) config('app.url'), '/'),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $store = $request->user()->store;

        $rawSlug = (string) $request->input('digital_menu_slug', '');
        $normalizedSlug = Str::slug($rawSlug);

        $rawSubdomain = trim((string) $request->input('digital_menu_subdomain', ''));
        $normalizedSubdomain = $rawSubdomain !== '' ? Str::slug($rawSubdomain) : null;

        $rawDomain = strtolower(trim((string) $request->input('digital_menu_custom_domain', '')));
        $rawDomain = preg_replace('#^https?://#', '', $rawDomain) ?? '';
        $rawDomain = rtrim(explode('/', $rawDomain)[0], '/');
        $normalizedDomain = $rawDomain !== '' ? $rawDomain : null;

        $request->merge([
            'digital_menu_enabled' => filter_var($request->input('digital_menu_enabled', false), FILTER_VALIDATE_BOOLEAN),
            'digital_menu_cash_enabled' => filter_var($request->input('digital_menu_cash_enabled', false), FILTER_VALIDATE_BOOLEAN),
            'digital_menu_show_delivery_time' => filter_var($request->input('digital_menu_show_delivery_time', false), FILTER_VALIDATE_BOOLEAN),
            'digital_menu_preparation_minutes' => $request->input('digital_menu_preparation_minutes', 30),
            'digital_menu_delivery_minutes_per_km' => $request->input('digital_menu_delivery_minutes_per_km', 5),
            'digital_menu_slug' => $normalizedSlug,
            'digital_menu_subdomain' => $normalizedSubdomain,
            'digital_menu_custom_domain' => $normalizedDomain,
        ]);

        $data = $request->validate([
            'digital_menu_enabled' => ['required', 'boolean'],
            'digital_menu_cash_enabled' => ['required', 'boolean'],
            'digital_menu_show_delivery_time' => ['required', 'boolean'],
            'digital_menu_preparation_minutes' => ['required', 'integer', 'min:1', 'max:600'],
            'digital_menu_delivery_minutes_per_km' => ['required', 'integer', 'min:0', 'max:120'],
            'digital_menu_slug' => [
                'required',
                'string',
                'min:2',
                'max:120',
                'regex:/^[a-z0-9-]+$/',
                Rule::unique('stores', 'digital_menu_slug')->ignore($store->id),
            ],
            'digital_menu_subdomain' => [
                'nullable',
                'string',
                'min:2',
                'max:120',
                'regex:/^[a-z0-9-]+$/',
                Rule::unique('stores', 'digital_menu_subdomain')->ignore($store->id),
            ],
            'digital_menu_custom_domain' => [
                'nullable',
                'string',
                'max:255',
                'regex:/^[a-z0-9.-]+\.[a-z]{2,}$/',
                Rule::unique('stores', 'digital_menu_custom_domain')->ignore($store->id),
            ],
            'digital_menu_theme' => ['required', 'string', 'in:modern,dark,classic,minimal,vibrant'],
            'digital_menu_primary_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'digital_menu_secondary_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'digital_menu_background_color' => ['nullable', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'digital_menu_description' => ['nullable', 'string', 'max:500'],
        ], [
            'digital_menu_slug.unique' => 'Este endereço de cardápio já está em uso por outra loja.',
            'digital_menu_slug.regex' => 'O nome do link deve conter apenas letras minúsculas, números e hífens.',
            'digital_menu_subdomain.unique' => 'Este subdomínio já está em uso por outra loja.',
            'digital_menu_custom_domain.unique' => 'Este domínio próprio já está vinculado a outra loja.',
            'digital_menu_custom_domain.regex' => 'Informe um domínio válido (ex: cardapio.sualoja.com.br).',
        ]);

        $store->update($data);

        StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->update(['cash_enabled' => $data['digital_menu_cash_enabled']]);

        return back()->with('success', 'Configurações do Cardápio Digital atualizadas com sucesso!');
    }
}
