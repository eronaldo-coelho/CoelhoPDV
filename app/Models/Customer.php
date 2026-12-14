<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Customer extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'name',
        'first_name',
        'last_name',
        'phone',
        'secondary_phone',
        'email',
        'document',
        'birth_date',
        'gender',
        'photo_path',
        'preferred_name',
        'profession',
        'company',
        'personal_notes',
        'address',
        'neighborhood',
        'city',
        'notes',
        'customer_source',
        'referral_name',
        'preferred_service',
        'preferred_payment_method',
        'preferred_order_time',
        'preferred_channel',
        'commercial_notes',
        'is_active',
        'created_by',
        'segment',
        'loyalty_points',
        'total_spent',
        'orders_count',
        'last_order_at',
    ];

    protected function casts(): array
    {
        return [
            'loyalty_points' => 'integer',
            'total_spent' => 'float',
            'orders_count' => 'integer',
            'last_order_at' => 'datetime',
            'birth_date' => 'date',
            'is_active' => 'boolean',
        ];
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(CustomerAddress::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
