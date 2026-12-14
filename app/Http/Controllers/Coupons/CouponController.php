<?php

namespace App\Http\Controllers\Coupons;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Services\CouponService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CouponController extends Controller
{
    public function index(Request $request): Response
    {
        $coupons = Coupon::query()
            ->withCount('redemptions')
            ->withSum('redemptions', 'discount_amount')
            ->latest('id')
            ->get()
            ->map(function (Coupon $coupon): array {
                return [
                    'id' => $coupon->id,
                    'code' => $coupon->code,
                    'name' => $coupon->name,
                    'description' => $coupon->description,
                    'discount_type' => $coupon->discount_type,
                    'discount_value' => (float) $coupon->discount_value,
                    'max_discount_amount' => $coupon->max_discount_amount !== null ? (float) $coupon->max_discount_amount : null,
                    'min_order_value' => $coupon->min_order_value !== null ? (float) $coupon->min_order_value : null,
                    'max_uses' => $coupon->max_uses,
                    'max_uses_per_customer' => $coupon->max_uses_per_customer,
                    'used_count' => (int) $coupon->used_count,
                    'first_order_only' => (bool) $coupon->first_order_only,
                    'applicable_channels' => $coupon->applicable_channels,
                    'starts_at' => $coupon->starts_at?->toIso8601String(),
                    'expires_at' => $coupon->expires_at?->toIso8601String(),
                    'is_active' => (bool) $coupon->is_active,
                    'is_expired' => $coupon->isExpired(),
                    'is_exhausted' => $coupon->isExhausted(),
                    'is_not_started' => $coupon->isNotStarted(),
                    'is_available' => $coupon->isCurrentlyAvailable(),
                    'formatted_discount' => $coupon->formattedDiscount(),
                    'total_discount_granted' => round((float) ($coupon->redemptions_sum_discount_amount ?? 0), 2),
                    'created_at' => $coupon->created_at?->format('d/m/Y'),
                ];
            });

        $totalDiscountGranted = round((float) CouponRedemption::sum('discount_amount'), 2);
        $totalRedemptions = (int) CouponRedemption::count();

        return Inertia::render('Coupons/Index', [
            'coupons' => $coupons,
            'summary' => [
                'total' => $coupons->count(),
                'active' => $coupons->where('is_available', true)->count(),
                'totalRedemptions' => $totalRedemptions,
                'totalDiscountGranted' => $totalDiscountGranted,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Coupons/Form', [
            'coupon' => null,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateCoupon($request);
        $validated['created_by'] = $request->user()?->id;

        $coupon = Coupon::create($validated);

        return redirect()
            ->route('coupons.index')
            ->with('success', "Cupom {$coupon->code} criado com sucesso!");
    }

    public function edit(Coupon $coupon): Response
    {
        return Inertia::render('Coupons/Form', [
            'coupon' => [
                'id' => $coupon->id,
                'code' => $coupon->code,
                'name' => $coupon->name,
                'description' => $coupon->description,
                'discount_type' => $coupon->discount_type,
                'discount_value' => (float) $coupon->discount_value,
                'max_discount_amount' => $coupon->max_discount_amount !== null ? (float) $coupon->max_discount_amount : null,
                'min_order_value' => $coupon->min_order_value !== null ? (float) $coupon->min_order_value : null,
                'max_uses' => $coupon->max_uses,
                'max_uses_per_customer' => $coupon->max_uses_per_customer,
                'used_count' => (int) $coupon->used_count,
                'first_order_only' => (bool) $coupon->first_order_only,
                'applicable_channels' => $coupon->applicable_channels,
                'starts_at' => $coupon->starts_at?->format('Y-m-d\TH:i'),
                'expires_at' => $coupon->expires_at?->format('Y-m-d\TH:i'),
                'is_active' => (bool) $coupon->is_active,
            ],
        ]);
    }

    public function update(Request $request, Coupon $coupon): RedirectResponse
    {
        $validated = $this->validateCoupon($request, $coupon->id);
        $coupon->update($validated);

        return redirect()
            ->route('coupons.index')
            ->with('success', "Cupom {$coupon->code} atualizado com sucesso!");
    }

    public function toggle(Coupon $coupon): RedirectResponse
    {
        $coupon->update(['is_active' => ! $coupon->is_active]);
        $statusLabel = $coupon->is_active ? 'ativado' : 'pausado';

        return back()->with('success', "Cupom {$coupon->code} {$statusLabel}.");
    }

    public function destroy(Coupon $coupon): RedirectResponse
    {
        $code = $coupon->code;
        $coupon->delete();

        return redirect()
            ->route('coupons.index')
            ->with('success', "Cupom {$code} excluído.");
    }

    public function validateCode(Request $request, CouponService $couponService): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'subtotal' => ['required', 'numeric', 'min:0'],
            'channel' => ['nullable', 'in:pdv,delivery'],
            'customer_id' => ['nullable', 'integer'],
        ]);

        try {
            $result = $couponService->validateAndCalculate(
                code: $validated['code'],
                subtotal: (float) $validated['subtotal'],
                channel: $validated['channel'] ?? 'pdv',
                customerId: ! empty($validated['customer_id']) ? (int) $validated['customer_id'] : null,
                storeId: $request->user()?->store_id,
            );

            return response()->json([
                'valid' => true,
                'coupon' => [
                    'id' => $result['coupon']->id,
                    'code' => $result['coupon']->code,
                    'name' => $result['coupon']->name,
                    'discount_type' => $result['coupon']->discount_type,
                    'discount_value' => (float) $result['coupon']->discount_value,
                    'formatted_discount' => $result['coupon']->formattedDiscount(),
                ],
                'discount' => $result['discount'],
                'message' => "Cupom {$result['coupon']->code} aplicado! Desconto de R$ ".number_format($result['discount'], 2, ',', '.'),
            ]);
        } catch (ValidationException $e) {
            $errors = $e->errors();
            $message = collect($errors)->flatten()->first() ?? 'Cupom inválido.';

            return response()->json([
                'valid' => false,
                'message' => $message,
            ], 422);
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function validateCoupon(Request $request, ?int $ignoreId = null): array
    {
        $storeId = $request->user()?->store_id;

        $request->merge([
            'code' => mb_strtoupper(trim((string) $request->input('code', ''))),
        ]);

        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'min:2',
                'max:40',
                'regex:/^[A-Z0-9_-]+$/',
                Rule::unique('coupons', 'code')
                    ->where('store_id', $storeId)
                    ->ignore($ignoreId),
            ],
            'name' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'discount_type' => ['required', 'in:percentage,fixed'],
            'discount_value' => [
                'required',
                'numeric',
                'gt:0',
                function (string $attribute, mixed $value, \Closure $fail) use ($request): void {
                    if ($request->input('discount_type') === 'percentage' && (float) $value > 100) {
                        $fail('O desconto em porcentagem não pode ser maior que 100%.');
                    }
                },
            ],
            'max_discount_amount' => ['nullable', 'numeric', 'gt:0'],
            'min_order_value' => ['nullable', 'numeric', 'min:0'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'max_uses_per_customer' => ['nullable', 'integer', 'min:1'],
            'first_order_only' => ['boolean'],
            'applicable_channels' => ['required', 'in:all,pdv,delivery'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['boolean'],
        ], [
            'code.required' => 'Informe o código do cupom.',
            'code.regex' => 'O código deve conter apenas letras, números, hífen (-) ou underline (_).',
            'code.unique' => 'Já existe um cupom com este código na sua loja.',
            'discount_value.required' => 'Informe o valor do desconto.',
            'discount_value.gt' => 'O valor do desconto deve ser maior que zero.',
            'expires_at.after_or_equal' => 'A data de vencimento deve ser igual ou posterior à data de início.',
        ]);

        if ($validated['discount_type'] === 'fixed') {
            $validated['max_discount_amount'] = null;
        }

        $validated['first_order_only'] = (bool) ($validated['first_order_only'] ?? false);
        $validated['is_active'] = (bool) ($validated['is_active'] ?? true);

        return $validated;
    }
}
