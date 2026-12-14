<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'code',
        'name',
        'description',
        'discount_type',
        'discount_value',
        'max_discount_amount',
        'min_order_value',
        'max_uses',
        'max_uses_per_customer',
        'used_count',
        'first_order_only',
        'applicable_channels',
        'starts_at',
        'expires_at',
        'is_active',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'discount_value' => 'float',
            'max_discount_amount' => 'float',
            'min_order_value' => 'float',
            'max_uses' => 'integer',
            'max_uses_per_customer' => 'integer',
            'used_count' => 'integer',
            'first_order_only' => 'boolean',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function setCodeAttribute(string $value): void
    {
        $this->attributes['code'] = mb_strtoupper(trim($value));
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function redemptions(): HasMany
    {
        return $this->hasMany(CouponRedemption::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    public function isExhausted(): bool
    {
        return $this->max_uses !== null && $this->used_count >= $this->max_uses;
    }

    public function isNotStarted(): bool
    {
        return $this->starts_at !== null && $this->starts_at->isFuture();
    }

    public function isCurrentlyAvailable(): bool
    {
        return $this->is_active
            && ! $this->isExpired()
            && ! $this->isExhausted()
            && ! $this->isNotStarted();
    }

    public function formattedDiscount(): string
    {
        if ($this->discount_type === 'percentage') {
            $pct = rtrim(rtrim(number_format($this->discount_value, 2, ',', '.'), '0'), ',');
            $text = "{$pct}%";
            if ($this->max_discount_amount !== null && $this->max_discount_amount > 0) {
                $text .= ' (máx. R$ '.number_format($this->max_discount_amount, 2, ',', '.').')';
            }

            return $text;
        }

        return 'R$ '.number_format($this->discount_value, 2, ',', '.');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function availableForChannel(string $channel): array
    {
        return static::query()
            ->where('is_active', true)
            ->whereIn('applicable_channels', ['all', $channel])
            ->orderBy('code')
            ->get()
            ->filter(fn (self $coupon) => $coupon->isCurrentlyAvailable())
            ->values()
            ->map(fn (self $coupon): array => [
                'id' => $coupon->id,
                'code' => $coupon->code,
                'name' => $coupon->name,
                'discount_type' => $coupon->discount_type,
                'discount_value' => (float) $coupon->discount_value,
                'formatted_discount' => $coupon->formattedDiscount(),
                'min_order_value' => $coupon->min_order_value !== null ? (float) $coupon->min_order_value : null,
                'first_order_only' => (bool) $coupon->first_order_only,
                'max_uses_per_customer' => $coupon->max_uses_per_customer,
            ])
            ->all();
    }
}
