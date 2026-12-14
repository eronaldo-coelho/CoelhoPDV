<?php

namespace App\Http\Controllers\Waiter;

use App\Http\Controllers\Controller;
use App\Models\KitchenTicket;
use App\Models\RestaurantTable;
use App\Services\WaiterService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class WaiterController extends Controller
{
    public function __construct(private readonly WaiterService $service) {}

    public function index(Request $request): Response
    {
        $user = $request->user()->loadMissing('roleRelation');
        $isAdmin = $user->role === 'admin' || (bool) $user->roleRelation?->is_admin;
        $validated = $isAdmin ? $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'waiter_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('store_id', $user->store_id)],
            'table_id' => ['nullable', 'integer', Rule::exists('restaurant_tables', 'id')->where('store_id', $user->store_id)],
        ]) : [];
        $date = $isAdmin ? ($validated['date'] ?? now()->toDateString()) : null;
        $waiters = $isAdmin ? $this->service->waiterOptions((int) $user->store_id) : [];
        $waiterIds = array_column($waiters, 'id');
        $tipTotals = $isAdmin
            ? $this->service->tipTotalsByWaiter((int) $user->store_id, $waiterIds, $date)
            : [];
        $waitersWithTips = array_map(fn (array $waiter): array => [
            ...$waiter,
            'tips' => $tipTotals[$waiter['id']] ?? 0.0,
        ], $waiters);

        return Inertia::render('Waiter/Index', [
            'tickets' => $this->service->ticketsForWaiter(
                (int) $user->store_id,
                (int) $user->id,
                'all',
                $isAdmin,
                isset($validated['waiter_id']) ? (int) $validated['waiter_id'] : null,
                isset($validated['table_id']) ? (int) $validated['table_id'] : null,
                $date,
            ),
            'isAdmin' => $isAdmin,
            'waiters' => $waitersWithTips,
            'tables' => $isAdmin
                ? RestaurantTable::query()->where('store_id', $user->store_id)->orderBy('sort_order')->orderBy('name')->get(['id', 'name'])
                : [],
            'filters' => [
                'date' => $date,
                'waiter_id' => isset($validated['waiter_id']) ? (int) $validated['waiter_id'] : null,
                'table_id' => isset($validated['table_id']) ? (int) $validated['table_id'] : null,
            ],
            'tipsToday' => $isAdmin
                ? array_sum(array_column($waitersWithTips, 'tips'))
                : $this->service->tipsForWaiterToday((int) $user->store_id, (int) $user->id),
        ]);
    }

    public function deliver(Request $request, KitchenTicket $ticket): RedirectResponse
    {
        $user = $request->user()->loadMissing('roleRelation');
        $this->service->markTicketDelivered(
            (int) $ticket->id,
            (int) $user->store_id,
            (int) $user->id,
            $user->role === 'admin' || (bool) $user->roleRelation?->is_admin,
        );

        return back()->with('success', 'Pedido marcado como entregue.');
    }
}
