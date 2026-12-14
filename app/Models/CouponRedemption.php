<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CouponRedemption extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'coupon_id',
        'order_id',
        'customer_id',
        'discount_amount',
        'order_subtotal',
        'redeemed_at',
    ];

    protected function casts(): array
    {
        return [
            'discount_amount' => 'float',
            'order_subtotal' => 'float',
            'redeemed_at' => 'datetime',
        ];
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }
}
