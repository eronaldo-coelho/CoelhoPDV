<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class KitchenTicket extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'table_session_id',
        'order_id',
        'sequence',
        'status',
        'priority',
        'notes',
        'submitted_at',
        'accepted_at',
        'ready_at',
        'served_at',
        'cancelled_at',
        'estimated_minutes',
    ];

    protected function casts(): array
    {
        return [
            'sequence' => 'integer',
            'priority' => 'integer',
            'submitted_at' => 'datetime',
            'accepted_at' => 'datetime',
            'ready_at' => 'datetime',
            'served_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'estimated_minutes' => 'integer',
        ];
    }

    public const STATUS_QUEUED = 'queued';

    public const STATUS_PREPARING = 'preparing';

    public const STATUS_READY = 'ready';

    public const STATUS_SERVED = 'served';

    public const STATUS_CANCELLED = 'cancelled';

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function tableSession(): BelongsTo
    {
        return $this->belongsTo(TableSession::class);
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(KitchenTicketItem::class)->orderBy('id', 'asc');
    }

    public function isActive(): bool
    {
        return in_array($this->status, [self::STATUS_QUEUED, self::STATUS_PREPARING, self::STATUS_READY], true);
    }
}
