<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\StorePaymentConfig;
use App\Services\Payments\MercadoPagoPointService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class StoreSettingsController extends Controller
{
    public function index(Request $request)
    {
        $store = $request->user()->store;

        return Inertia::render('Settings/Store', ['store' => $store]);
    }

    public function paymentMethods(Request $request, MercadoPagoPointService $pointService): Response
    {
        $store = $request->user()->store;
        $mpConfig = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->first();
        $pointTerminals = [];
        $pointTerminalNotice = null;

        if ($mpConfig?->is_active) {
            try {
                $pointTerminals = $pointService->listTerminals($store);
            } catch (\Throwable) {
                $pointTerminalNotice = 'Não foi possível carregar as maquininhas. Reconecte o Mercado Pago para atualizar a lista.';
            }
        }

        return Inertia::render('Settings/Payments', [
            'pointTerminals' => $pointTerminals,
            'pointTerminalNotice' => $pointTerminalNotice,
            'pointTerminalAssignments' => $mpConfig?->point_terminal_assignments ?? [],
            'mpConfig' => $mpConfig ? [
                'is_active' => (bool) $mpConfig->is_active,
                'can_auto_charge' => (bool) $mpConfig->is_active
                    && filled($mpConfig->mp_access_token)
                    && filled($mpConfig->mp_public_key),
                'pix_enabled' => (bool) $mpConfig->pix_enabled,
                'debit_enabled' => (bool) $mpConfig->debit_enabled,
                'credit_enabled' => (bool) $mpConfig->credit_enabled,
                'cash_enabled' => (bool) $mpConfig->cash_enabled,
                'digital_menu_auto_charge' => (bool) $mpConfig->digital_menu_auto_charge,
                'credit_min_amount' => (float) $mpConfig->credit_min_amount,
                'credit_max_installments' => (int) $mpConfig->credit_max_installments,
                'credit_interest_percent' => (float) $mpConfig->credit_interest_percent,
            ] : null,
        ]);
    }

    public function update(Request $request)
    {
        $store = $request->user()->store;

        $normalizedHours = $this->normalizeOpeningHoursInput($request->input('opening_hours'));
        $request->merge([
            'opening_hours' => $normalizedHours,
            'enforce_opening_hours' => filter_var($request->input('enforce_opening_hours', false), FILTER_VALIDATE_BOOLEAN),
            'remove_logo' => filter_var($request->input('remove_logo', false), FILTER_VALIDATE_BOOLEAN),
        ]);

        $data = $request->validate([
            'document_type' => ['required', 'in:cpf,cnpj'],
            'document_number' => [
                'required',
                'string',
                'max:20',
                Rule::unique('stores', 'document_number')->ignore($store->id),
            ],
            'legal_name' => ['required', 'string', 'max:255'],
            'trade_name' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'logo' => ['nullable', 'image', 'max:4096'],
            'remove_logo' => ['nullable', 'boolean'],
            'opening_hours' => ['nullable', 'array'],
            'opening_hours.*.open' => ['nullable', 'boolean'],
            'opening_hours.*.intervals' => ['nullable', 'array'],
            'opening_hours.*.intervals.*.start' => ['nullable', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'opening_hours.*.intervals.*.end' => ['nullable', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'enforce_opening_hours' => ['nullable', 'boolean'],
            'delivery_notification_sound' => ['nullable', 'string', 'in:1,2,3,4,5,6'],
        ]);

        if ($request->boolean('remove_logo') && $store->logo_path) {
            Storage::disk('public')->delete($store->logo_path);
            $data['logo_path'] = null;
        }

        if ($request->hasFile('logo')) {
            if ($store->logo_path) {
                Storage::disk('public')->delete($store->logo_path);
            }
            $data['logo_path'] = $request->file('logo')->store('logos', 'public');
        }

        $data['enforce_opening_hours'] = $request->boolean('enforce_opening_hours');

        $store->update($data);

        return back()->with('success', 'Configurações e aparência da loja atualizadas!');
    }

    public function updatePaymentMethods(Request $request, MercadoPagoPointService $pointService): JsonResponse
    {
        $store = $request->user()->store;

        $validated = $request->validate([
            'pix_enabled' => ['required', 'boolean'],
            'debit_enabled' => ['required', 'boolean'],
            'credit_enabled' => ['required', 'boolean'],
            'cash_enabled' => ['required', 'boolean'],
            'digital_menu_auto_charge' => ['required', 'boolean'],
            'credit_min_amount' => ['required', 'numeric', 'min:1', 'max:100000'],
            'credit_max_installments' => ['required', 'integer', 'min:1', 'max:24'],
            'credit_interest_percent' => ['required', 'numeric', 'min:0', 'max:100'],
            'point_terminal_assignments' => ['nullable', 'array'],
            'point_terminal_assignments.pdv' => ['nullable', 'string', 'max:120'],
            'point_terminal_assignments.delivery' => ['nullable', 'string', 'max:120'],
            'point_terminal_assignments.salao' => ['nullable', 'string', 'max:120'],
        ]);

        $assignments = $validated['point_terminal_assignments'] ?? [];
        $selectedTerminalIds = array_values(array_unique(array_filter($assignments)));
        if ($selectedTerminalIds !== []) {
            try {
                $availableTerminalIds = collect($pointService->listTerminals($store))->pluck('id')->all();
            } catch (\Throwable) {
                throw ValidationException::withMessages([
                    'point_terminal_assignments' => 'Não foi possível validar as maquininhas. Reconecte o Mercado Pago e tente novamente.',
                ]);
            }

            if (array_diff($selectedTerminalIds, $availableTerminalIds) !== []) {
                throw ValidationException::withMessages([
                    'point_terminal_assignments' => 'Uma das maquininhas selecionadas não está mais disponível. Atualize a lista e tente novamente.',
                ]);
            }

            try {
                $pointService->enableIntegratedMode($store, $selectedTerminalIds);
            } catch (\Throwable) {
                throw ValidationException::withMessages([
                    'point_terminal_assignments' => 'Não foi possível preparar as maquininhas selecionadas. Tente novamente.',
                ]);
            }
        }

        if ($validated['digital_menu_auto_charge']) {
            $mercadoPagoConfig = StorePaymentConfig::where('store_id', $store->id)
                ->where('provider', 'mercadopago')
                ->where('is_active', true)
                ->whereNotNull('mp_access_token')
                ->first();

            if (! $mercadoPagoConfig) {
                return response()->json([
                    'message' => 'Conecte o Mercado Pago antes de ativar a cobrança automática de cartões.',
                ], 422);
            }

            if (! filled($mercadoPagoConfig->mp_public_key)) {
                return response()->json([
                    'message' => 'A chave pública não foi recebida na autorização do Mercado Pago. Reconecte sua conta para ativar a cobrança automática de cartões.',
                ], 422);
            }
        }

        $config = StorePaymentConfig::firstOrCreate(
            ['store_id' => $store->id, 'provider' => 'mercadopago'],
            ['is_active' => false]
        );

        $config->update($validated);
        $store->update(['digital_menu_cash_enabled' => $validated['cash_enabled']]);

        return response()->json(['message' => 'Formas de pagamento do cardápio atualizadas!']);
    }

    /**
     * Normaliza os horários recebidos via FormData/JSON garantindo booleanos e formato HH:MM.
     */
    private function normalizeOpeningHoursInput(mixed $raw): ?array
    {
        if (! is_array($raw)) {
            return null;
        }

        $normalized = [];
        foreach ($raw as $day => $config) {
            if (! is_array($config)) {
                continue;
            }

            $intervals = [];
            if (isset($config['intervals']) && is_array($config['intervals'])) {
                foreach ($config['intervals'] as $interval) {
                    if (! is_array($interval)) {
                        continue;
                    }
                    $start = substr(trim((string) ($interval['start'] ?? '')), 0, 5);
                    $end = substr(trim((string) ($interval['end'] ?? '')), 0, 5);
                    if ($start !== '' || $end !== '') {
                        $intervals[] = [
                            'start' => $start ?: '08:00',
                            'end' => $end ?: '22:00',
                        ];
                    }
                }
            }

            $normalized[$day] = [
                'open' => filter_var($config['open'] ?? false, FILTER_VALIDATE_BOOLEAN),
                'intervals' => $intervals,
            ];
        }

        return $normalized;
    }
}
