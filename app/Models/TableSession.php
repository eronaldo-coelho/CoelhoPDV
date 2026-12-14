<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TableSession extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'restaurant_table_id',
        'opened_by_user_id',
        'waiter_user_id',
        'party_size',
        'status',
        'billing_mode',
        'opened_at',
        'settling_at',
        'closed_at',
        'cancelled_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'party_size' => 'integer',
            'opened_at' => 'datetime',
            'settling_at' => 'datetime',
            'closed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public const STATUS_OPEN = 'open';

    public const STATUS_SETTLING = 'settling';

    public const STATUS_CLOSED = 'closed';

    public const STATUS_CANCELLED = 'cancelled';

    public const BILLING_SINGLE = 'single';

    public const BILLING_SPLIT = 'split';

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function restaurantTable(): BelongsTo
    {
        return $this->belongsTo(RestaurantTable::class, 'restaurant_table_id');
    }

    public function openedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by_user_id');
    }

    public function waiter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'waiter_user_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'table_session_id');
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(KitchenTicket::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(TablePayment::class);
    }

    public function isOpen(): bool
    {
        return $this->status === self::STATUS_OPEN;
    }

    public function totalPaid(): float
    {
        return (float) $this->payments()->sum('amount');
    }
}
