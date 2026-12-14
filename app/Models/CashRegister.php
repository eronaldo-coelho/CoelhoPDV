<?php

namespace App\Models;

use App\Models\Concerns\BelongsToStore;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class CashRegister extends Model
{
    use BelongsToStore;

    protected $fillable = [
        'store_id',
        'user_id',
        'status',
        'opening_balance',
        'expected_balance',
        'closing_balance',
        'difference',
        'opened_at',
        'closed_at',
        'notes',
    ];

    protected $casts = [
        'opening_balance' => 'decimal:2',
        'expected_balance' => 'decimal:2',
        'closing_balance' => 'decimal:2',
        'difference' => 'decimal:2',
        'opened_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function movements(): HasMany
    {
        return $this->hasMany(CashMovement::class)->latest();
    }

    /**
     * Return the active open register, or auto-open one when the store
     * enforces opening hours and is currently open in Brasília time.
     */
    public static function ensureOpenForStore(?Store $store, ?int $userId = null): ?self
    {
        $openRegister = static::where('status', 'open')->latest('opened_at')->first();
        if ($openRegister) {
            return $openRegister;
        }

        if (! $store || ! $store->enforce_opening_hours || ! $store->isOpenNow()) {
            return null;
        }

        return DB::transaction(function () use ($store, $userId): self {
            $existing = static::where('status', 'open')->latest('opened_at')->lockForUpdate()->first();
            if ($existing) {
                return $existing;
            }

            $register = static::create([
                'store_id' => $store->id,
                'user_id' => $userId,
                'status' => 'open',
                'opening_balance' => 0,
                'opened_at' => now('America/Sao_Paulo'),
                'notes' => 'Abertura automática dentro do horário de funcionamento (Horário de Brasília).',
            ]);

            CashMovement::create([
                'store_id' => $store->id,
                'cash_register_id' => $register->id,
                'user_id' => $userId,
                'type' => 'opening',
                'payment_method' => 'dinheiro',
                'amount' => 0,
                'description' => 'Abertura automática de caixa conforme horário de funcionamento',
            ]);

            return $register;
        });
    }
}
