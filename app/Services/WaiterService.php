<?php

namespace App\Services;

use App\Models\KitchenTicket;
use App\Models\KitchenTicketItem;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\TablePayment;
use App\Models\TableSession;
use App\Models\User;
use App\Services\Payments\PaymentOrchestrator;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WaiterService
{
    /** @return Collection<int, KitchenTicket> */
    public function ticketsForWaiter(
        int $storeId,
        int $userId,
        string $status = 'all',
        bool $isAdmin = false,
        ?int $waiterId = null,
        ?int $tableId = null,
        ?string $date = null,
    ): Collection {
        $statuses = match ($status) {
            KitchenTicket::STATUS_READY => [KitchenTicket::STATUS_READY],
            KitchenTicket::STATUS_SERVED => [KitchenTicket::STATUS_SERVED],
            default => [KitchenTicket::STATUS_READY, KitchenTicket::STATUS_SERVED],
        };
        $day = $date ? now()->parse($date) : now();
        $dayStart = $day->copy()->startOfDay();
        $dayEnd = $day->copy()->endOfDay();

        $tickets = KitchenTicket::query()->where('store_id', $storeId);

        if ($isAdmin) {
            $tickets->whereIn('status', $statuses)
                ->whereHas('tableSession', function ($sessions) use ($storeId, $waiterId, $tableId): void {
                    $sessions->where('store_id', $storeId)
                        ->when($waiterId !== null, fn (Builder $query) => $query->where('waiter_user_id', $waiterId))
                        ->when($tableId !== null, fn (Builder $query) => $query->where('restaurant_table_id', $tableId));
                })
                ->where(function ($query) use ($statuses, $dayStart, $dayEnd): void {
                    if (in_array(KitchenTicket::STATUS_READY, $statuses, true)) {
                        $query->orWhere(function ($ready) use ($dayStart, $dayEnd): void {
                            $ready->where('status', KitchenTicket::STATUS_READY)
                                ->whereBetween('ready_at', [$dayStart, $dayEnd])
                                ->whereHas('tableSession', fn ($sessions) => $sessions->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING]));
                        });
                    }

                    if (in_array(KitchenTicket::STATUS_SERVED, $statuses, true)) {
                        $query->orWhere(function ($served) use ($dayStart, $dayEnd): void {
                            $served->where('status', KitchenTicket::STATUS_SERVED)
                                ->whereBetween('served_at', [$dayStart, $dayEnd]);
                        });
                    }
                });
        } else {
            $tickets->where(function ($query) use ($statuses, $storeId, $userId, $dayStart, $dayEnd): void {
                if (in_array(KitchenTicket::STATUS_READY, $statuses, true)) {
                    $query->orWhere(function ($ready) use ($storeId, $userId): void {
                        $ready->where('status', KitchenTicket::STATUS_READY)
                            ->whereHas('tableSession', function ($sessions) use ($storeId, $userId): void {
                                $sessions->where('store_id', $storeId)
                                    ->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING])
                                    ->where(function ($assignment) use ($userId): void {
                                        $assignment->where('waiter_user_id', $userId)
                                            ->orWhereNull('waiter_user_id');
                                    });
                            });
                    });
                }

                if (in_array(KitchenTicket::STATUS_SERVED, $statuses, true)) {
                    $query->orWhere(function ($served) use ($storeId, $userId, $dayStart, $dayEnd): void {
                        $served->where('status', KitchenTicket::STATUS_SERVED)
                            ->whereBetween('served_at', [$dayStart, $dayEnd])
                            ->whereHas('tableSession', function ($sessions) use ($storeId, $userId): void {
                                $sessions->where('store_id', $storeId)
                                    ->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING])
                                    ->where('waiter_user_id', $userId);
                            });
                    });
                }
            });
        }

        return $tickets
            ->with([
                'tableSession:id,store_id,restaurant_table_id,waiter_user_id,party_size,status',
                'tableSession.restaurantTable:id,name',
                'tableSession.waiter:id,name',
                'items',
            ])
            ->orderByRaw("CASE WHEN status = 'ready' THEN 0 ELSE 1 END")
            ->orderBy('ready_at')
            ->orderBy('id')
            ->limit(100)
            ->get();
    }

    /** @return array<int, array{id: int, name: string}> */
    public function waiterOptions(int $storeId): array
    {
        $assignedIds = TableSession::query()
            ->where('store_id', $storeId)
            ->whereNotNull('waiter_user_id')
            ->distinct()
            ->pluck('waiter_user_id')
            ->map(fn ($id): int => (int) $id);

        return User::query()
            ->where('store_id', $storeId)
            ->with(['roleRelation', 'store.plan'])
            ->get(['id', 'name', 'store_id', 'role', 'role_id'])
            ->filter(fn (User $user): bool => $assignedIds->contains((int) $user->id) || $user->hasPermission('garcom'))
            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)
            ->map(fn (User $user): array => ['id' => (int) $user->id, 'name' => $user->name])
            ->values()
            ->all();
    }

    /** @param array<int, int> $waiterIds
     * @return array<int, float>
     */
    public function tipTotalsByWaiter(int $storeId, array $waiterIds, ?string $date = null): array
    {
        if ($waiterIds === []) {
            return [];
        }

        $day = $date ? now()->parse($date) : now();

        return TablePayment::query()
            ->where('store_id', $storeId)
            ->whereIn('user_id', $waiterIds)
            ->where('notes', 'Gorjeta ao garçom')
            ->whereBetween('paid_at', [$day->copy()->startOfDay(), $day->copy()->endOfDay()])
            ->selectRaw('user_id, SUM(amount) as total')
            ->groupBy('user_id')
            ->pluck('total', 'user_id')
            ->mapWithKeys(fn ($total, $id): array => [(int) $id => (float) $total])
            ->all();
    }

    public function tipsForWaiterToday(int $storeId, int $userId): float
    {
        return (float) TablePayment::query()
            ->where('store_id', $storeId)
            ->where('user_id', $userId)
            ->where('notes', 'Gorjeta ao garçom')
            ->whereBetween('paid_at', [now()->startOfDay(), now()->endOfDay()])
            ->sum('amount');
    }

    public function markTicketDelivered(int $ticketId, int $storeId, int $userId, bool $isAdmin = false): KitchenTicket
    {
        return DB::transaction(function () use ($ticketId, $storeId, $userId, $isAdmin): KitchenTicket {
            $ticket = KitchenTicket::query()
                ->where('store_id', $storeId)
                ->lockForUpdate()
                ->findOrFail($ticketId);
            $session = TableSession::query()
                ->where('store_id', $storeId)
                ->lockForUpdate()
                ->findOrFail($ticket->table_session_id);

            if (! $isAdmin && $session->waiter_user_id !== null && (int) $session->waiter_user_id !== $userId) {
                throw new AuthorizationException('Esta comanda está atribuída a outro garçom.');
            }

            if (! in_array($session->status, [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING], true)) {
                throw ValidationException::withMessages(['ticket' => 'A comanda não está mais aberta.']);
            }

            if (! $isAdmin && $session->waiter_user_id === null) {
                $session->waiter_user_id = $userId;
                $session->save();
            }

            if ($ticket->status === KitchenTicket::STATUS_SERVED) {
                return $ticket->load(['items', 'tableSession.restaurantTable', 'tableSession.waiter']);
            }

            if ($ticket->status !== KitchenTicket::STATUS_READY) {
                throw ValidationException::withMessages(['ticket' => 'Somente pedidos prontos podem ser marcados como entregues.']);
            }

            $ticket->update([
                'status' => KitchenTicket::STATUS_SERVED,
                'served_at' => now(),
            ]);
            $ticket->items()->whereNull('served_at')->update(['served_at' => now()]);

            if ($session->status === TableSession::STATUS_SETTLING) {
                $hasUndeliveredTickets = $session->tickets()
                    ->whereIn('status', [KitchenTicket::STATUS_QUEUED, KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_READY])
                    ->exists();
                $sessionTotal = (float) KitchenTicketItem::query()
                    ->whereHas('ticket', fn ($tickets) => $tickets
                        ->where('table_session_id', $session->id)
                        ->where('status', '!=', KitchenTicket::STATUS_CANCELLED))
                    ->sum('total_price');

                if (! $hasUndeliveredTickets && $session->totalPaid() >= $sessionTotal) {
                    $session->update([
                        'status' => TableSession::STATUS_CLOSED,
                        'closed_at' => now(),
                    ]);
                }
            }

            return $ticket->fresh(['items', 'tableSession.restaurantTable', 'tableSession.waiter']);
        });
    }

    public function createTablePixCharge(
        int $sessionId,
        User $user,
        PaymentOrchestrator $orchestrator,
        ?string $customerCpf = null,
    ): PaymentTransaction {
        return DB::transaction(function () use ($sessionId, $user, $orchestrator, $customerCpf): PaymentTransaction {
            $session = TableSession::query()
                ->where('store_id', $user->store_id)
                ->lockForUpdate()
                ->findOrFail($sessionId);

            if (! in_array($session->status, [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING], true)) {
                throw ValidationException::withMessages(['session' => 'A comanda não está aberta.']);
            }

            if ($session->waiter_user_id !== null && (int) $session->waiter_user_id !== (int) $user->id) {
                throw new AuthorizationException('Esta comanda está atribuída a outro garçom.');
            }

            if ($session->waiter_user_id === null) {
                $session->waiter_user_id = $user->id;
                $session->save();
            }

            $pendingTransaction = PaymentTransaction::query()
                ->where('store_id', $user->store_id)
                ->where('channel', 'salao')
                ->where('status', 'PENDING')
                ->whereHas('order', fn ($orders) => $orders->where('table_session_id', $session->id))
                ->latest('id')
                ->first();

            if ($pendingTransaction) {
                return $pendingTransaction;
            }

            $session->load(['tickets' => fn ($tickets) => $tickets->where('status', '!=', KitchenTicket::STATUS_CANCELLED)->with('items')]);
            $ticketItems = $session->tickets->flatMap(fn (KitchenTicket $ticket) => $ticket->items);
            $subtotal = round((float) $ticketItems->sum('total_price'), 2);
            $amountDue = round($subtotal - $session->totalPaid(), 2);

            if ($ticketItems->isEmpty() || $amountDue <= 0) {
                throw ValidationException::withMessages(['session' => 'Não há saldo pendente para gerar o Pix desta comanda.']);
            }

            $nextNumber = ((int) Order::withoutGlobalScopes()->max('id')) + 1001;
            $order = Order::create([
                'store_id' => $session->store_id,
                'table_session_id' => $session->id,
                'code' => '#CP-'.$nextNumber,
                'user_id' => $user->id,
                'channel' => 'salao',
                'status' => 'pending',
                'payment_method' => 'pix',
                'subtotal' => $subtotal,
                'discount' => 0,
                'delivery_fee' => 0,
                'total' => $amountDue,
                'amount_paid' => 0,
                'change_amount' => 0,
                'notes' => "Pagamento Pix da comanda #{$session->id}",
            ]);

            foreach ($ticketItems as $ticketItem) {
                $order->items()->create([
                    'product_id' => $ticketItem->product_id,
                    'product_name' => $ticketItem->product_name,
                    'complements' => $ticketItem->complements,
                    'quantity' => $ticketItem->quantity,
                    'unit_price' => $ticketItem->unit_price,
                    'total_price' => $ticketItem->total_price,
                ]);
            }

            return $orchestrator->createPixTransaction(
                $order,
                $user->store,
                'salao',
                [
                    'name' => 'Cliente da mesa',
                    'cpfCnpj' => $customerCpf ? preg_replace('/\D/', '', $customerCpf) : null,
                ],
            );
        });
    }
}
