<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Services\CouponService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CouponApiController extends Controller
{
    public function index(Request $request)
    {
        $coupons = Coupon::where('store_id', $request->user()->store_id)->withCount('redemptions')->latest('id')->get();

        return response()->json(['cupons' => $coupons]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateCoupon($request);
        $validated['created_by'] = $request->user()->id;
        $coupon = Coupon::create($validated);

        return response()->json(['message' => 'Cupom criado.', 'cupom' => $coupon], 201);
    }

    public function update(Request $request, int $id)
    {
        $coupon = Coupon::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($coupon, 404);
        $coupon->update($this->validateCoupon($request, $id));

        return response()->json(['message' => 'Cupom atualizado.', 'cupom' => $coupon->fresh()]);
    }

    public function toggle(Request $request, int $id)
    {
        $coupon = Coupon::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($coupon, 404);
        $coupon->update(['is_active' => ! $coupon->is_active]);

        return response()->json(['message' => 'Cupom atualizado.', 'cupom' => $coupon, 'is_active' => (bool) $coupon->is_active]);
    }

    public function destroy(Request $request, int $id)
    {
        $coupon = Coupon::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($coupon, 404);
        $coupon->delete();

        return response()->json(['message' => 'Cupom removido.']);
    }

    public function validateCode(Request $request, CouponService $couponService)
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'subtotal' => ['required', 'numeric', 'min:0'],
            'channel' => ['nullable', Rule::in(['pdv', 'delivery'])],
            'customer_id' => ['nullable', Rule::exists('customers', 'id')->where('store_id', $request->user()->store_id)],
        ]);
        try {
            $result = $couponService->validateAndCalculate((string) $validated['code'], (float) $validated['subtotal'], $validated['channel'] ?? 'pdv', $validated['customer_id'] ?? null, $request->user()->store_id);

            return response()->json(['valid' => true, 'coupon' => $result['coupon'], 'discount' => $result['discount']]);
        } catch (ValidationException $exception) {
            return response()->json(['valid' => false, 'message' => collect($exception->errors())->flatten()->first() ?? 'Cupom inválido.'], 422);
        }
    }

    private function validateCoupon(Request $request, ?int $ignoreId = null): array
    {
        $request->merge([
            'code' => mb_strtoupper(trim((string) $request->input('code', ''))),
        ]);

        if (! $request->has('applicable_channels') && $request->has('applicable_channel')) {
            $request->merge([
                'applicable_channels' => $request->input('applicable_channel'),
            ]);
        }

        $validated = $request->validate([
            'code' => ['required', 'string', 'min:2', 'max:40', 'regex:/^[A-Z0-9_-]+$/', Rule::unique('coupons', 'code')->where('store_id', $request->user()->store_id)->ignore($ignoreId)],
            'name' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'discount_type' => ['required', Rule::in(['percentage', 'fixed'])],
            'discount_value' => ['required', 'numeric', 'gt:0'],
            'max_discount_amount' => ['nullable', 'numeric', 'gt:0'],
            'min_order_value' => ['nullable', 'numeric', 'min:0'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'max_uses_per_customer' => ['nullable', 'integer', 'min:1'],
            'first_order_only' => ['nullable', 'boolean'],
            'applicable_channels' => ['required', Rule::in(['all', 'pdv', 'delivery'])],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['nullable', 'boolean'],
        ]);
        if ($validated['discount_type'] === 'fixed') {
            $validated['max_discount_amount'] = null;
        }
        if ($validated['discount_type'] === 'percentage' && (float) $validated['discount_value'] > 100) {
            throw ValidationException::withMessages(['discount_value' => 'O desconto em porcentagem não pode ser maior que 100%.']);
        }
        $validated['first_order_only'] = (bool) ($validated['first_order_only'] ?? false);
        $validated['is_active'] = (bool) ($validated['is_active'] ?? true);

        return $validated;
    }
}
