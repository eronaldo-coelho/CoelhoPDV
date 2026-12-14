<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\CouponRedemption;
use App\Models\Order;
use Illuminate\Validation\ValidationException;

class CouponService
{
    /**
     * Validate a coupon code for a given store, subtotal, channel, and optional customer,
     * returning the Coupon model and calculated discount amount.
     *
     * @return array{coupon: Coupon, discount: float}
     */
    public function validateAndCalculate(
        string $code,
        float $subtotal,
        string $channel = 'pdv',
        ?int $customerId = null,
        ?int $storeId = null,
        bool $lockForUpdate = false,
    ): array {
        $normalizedCode = mb_strtoupper(trim($code));

        if ($normalizedCode === '') {
            throw ValidationException::withMessages([
                'coupon_code' => 'Informe o código do cupom.',
            ]);
        }

        $query = Coupon::query()->where('code', $normalizedCode);
        if ($storeId !== null) {
            $query->withoutGlobalScopes()->where('store_id', $storeId);
        }
        if ($lockForUpdate) {
            $query->lockForUpdate();
        }

        /** @var Coupon|null $coupon */
        $coupon = $query->first();

        if (! $coupon) {
            throw ValidationException::withMessages([
                'coupon_code' => "Cupom \"{$normalizedCode}\" não encontrado.",
            ]);
        }

        if (! $coupon->is_active) {
            throw ValidationException::withMessages([
                'coupon_code' => "O cupom \"{$coupon->code}\" está pausado no momento.",
            ]);
        }

        if ($coupon->isNotStarted()) {
            throw ValidationException::withMessages([
                'coupon_code' => "O cupom \"{$coupon->code}\" só entra em vigor em {$coupon->starts_at?->format('d/m/Y H:i')}.",
            ]);
        }

        if ($coupon->isExpired()) {
            throw ValidationException::withMessages([
                'coupon_code' => "O cupom \"{$coupon->code}\" expirou em {$coupon->expires_at?->format('d/m/Y H:i')}.",
            ]);
        }

        if ($coupon->applicable_channels !== 'all' && $coupon->applicable_channels !== $channel) {
            $channelLabel = $coupon->applicable_channels === 'pdv' ? 'PDV (Balcão)' : 'Delivery';
            throw ValidationException::withMessages([
                'coupon_code' => "O cupom \"{$coupon->code}\" é válido apenas para pedidos via {$channelLabel}.",
            ]);
        }

        if ($coupon->isExhausted()) {
            throw ValidationException::withMessages([
                'coupon_code' => "O cupom \"{$coupon->code}\" atingiu o limite máximo de {$coupon->max_uses} usos.",
            ]);
        }

        if ($coupon->min_order_value !== null && $subtotal < $coupon->min_order_value) {
            $minFormatted = 'R$ '.number_format($coupon->min_order_value, 2, ',', '.');
            throw ValidationException::withMessages([
                'coupon_code' => "O cupom \"{$coupon->code}\" exige pedido mínimo de {$minFormatted}.",
            ]);
        }

        if ($coupon->first_order_only) {
            if (! $customerId) {
                throw ValidationException::withMessages([
                    'coupon_code' => "O cupom \"{$coupon->code}\" é exclusivo para a primeira compra. Selecione o cliente.",
                ]);
            }

            $hasPreviousOrder = Order::query()
                ->when($storeId !== null, fn ($q) => $q->withoutGlobalScopes()->where('store_id', $storeId))
                ->where('customer_id', $customerId)
                ->whereIn('status', ['completed', 'delivered', 'preparing', 'ready_for_delivery', 'out_for_delivery', 'pending'])
                ->exists();

            if ($hasPreviousOrder) {
                throw ValidationException::withMessages([
                    'coupon_code' => "O cupom \"{$coupon->code}\" é válido apenas para a primeira compra do cliente.",
                ]);
            }
        }

        if ($coupon->max_uses_per_customer !== null) {
            if (! $customerId) {
                throw ValidationException::withMessages([
                    'coupon_code' => "O cupom \"{$coupon->code}\" possui limite por cliente. Selecione o cliente para aplicá-lo.",
                ]);
            }

            $customerUses = CouponRedemption::query()
                ->when($storeId !== null, fn ($q) => $q->withoutGlobalScopes()->where('store_id', $storeId))
                ->where('coupon_id', $coupon->id)
                ->where('customer_id', $customerId)
                ->count();

            if ($customerUses >= $coupon->max_uses_per_customer) {
                throw ValidationException::withMessages([
                    'coupon_code' => "Este cliente já atingiu o limite de uso do cupom \"{$coupon->code}\".",
                ]);
            }
        }

        $discount = $this->calculateDiscount($coupon, $subtotal);

        return [
            'coupon' => $coupon,
            'discount' => $discount,
        ];
    }

    public function calculateDiscount(Coupon $coupon, float $subtotal): float
    {
        if ($subtotal <= 0) {
            return 0.0;
        }

        if ($coupon->discount_type === 'percentage') {
            $discount = round($subtotal * ($coupon->discount_value / 100), 2);
            if ($coupon->max_discount_amount !== null && $coupon->max_discount_amount > 0) {
                $discount = min($discount, (float) $coupon->max_discount_amount);
            }
        } else {
            $discount = (float) $coupon->discount_value;
        }

        return round(min($discount, $subtotal), 2);
    }

    public function redeem(Coupon $coupon, Order $order, float $discountAmount): CouponRedemption
    {
        $coupon->increment('used_count');

        return CouponRedemption::create([
            'store_id' => $order->store_id,
            'coupon_id' => $coupon->id,
            'order_id' => $order->id,
            'customer_id' => $order->customer_id,
            'discount_amount' => $discountAmount,
            'order_subtotal' => $order->subtotal,
            'redeemed_at' => now(),
        ]);
    }
}
