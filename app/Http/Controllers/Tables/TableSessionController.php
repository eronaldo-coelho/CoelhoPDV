<?php

namespace App\Http\Controllers\Tables;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\KitchenTicket;
use App\Models\Product;
use App\Models\RestaurantTable;
use App\Models\TableSession;
use App\Models\User;
use App\Services\Payments\MercadoPagoPointService;
use App\Services\Payments\PaymentOrchestrator;
use App\Services\TableSessionService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class TableSessionController extends Controller
{
    public function __construct(private readonly TableSessionService $service) {}

    public function index(Request $request)
    {
        $storeId = (int) $request->user()->store_id;
        $tables = RestaurantTable::query()->where('store_id', $storeId)->orderBy('sort_order')->orderBy('name')->get();
        $sessions = TableSession::query()
            ->where('store_id', $storeId)
            ->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING])
            ->with(['restaurantTable', 'waiter', 'openedBy', 'tickets.items'])
            ->get();
        $waiters = User::query()
            ->where('store_id', $storeId)
            ->where('is_active', true)
            ->with(['roleRelation', 'store.plan'])
            ->get(['id', 'name', 'role_id', 'store_id'])
            ->filter(fn (User $user): bool => $user->hasPermission('garcom'))
            ->map(fn (User $user): array => ['id' => $user->id, 'name' => $user->name])
            ->values();

        return Inertia::render('Tables/Index', [
            'tables' => $tables,
            'sessions' => $sessions,
            'waiters' => $waiters,
        ]);
    }

    public function store(Request $request)
    {
        $user = $request->user();
        $validated = $request->validate([
            'restaurant_table_id' => ['required', 'integer'],
            'waiter_user_id' => ['nullable', 'integer', Rule::exists('users', 'id')->where('store_id', $user->store_id)],
            'waiter_unassigned' => ['nullable', 'boolean'],
            'party_size' => ['nullable', 'integer', 'min:1'],
            'notes' => ['nullable', 'string'],
        ]);

        if (! empty($validated['waiter_user_id'])) {
            $waiter = User::query()
                ->where('store_id', $user->store_id)
                ->with(['roleRelation', 'store.plan'])
                ->findOrFail($validated['waiter_user_id']);
            if (! $waiter->hasPermission('garcom')) {
                throw ValidationException::withMessages(['waiter_user_id' => 'Selecione um usuário com a permissão de garçom.']);
            }
        }

        $session = $this->service->openSession(
            (int) $user->store_id,
            (int) $validated['restaurant_table_id'],
            isset($validated['waiter_user_id']) ? (int) $validated['waiter_user_id'] : null,
            (int) ($validated['party_size'] ?? 1),
            $validated['notes'] ?? null,
            (int) $user->id,
            (bool) ($validated['waiter_unassigned'] ?? false),
        );

        return redirect()->route('tables.index')->with('success', "Comanda #{$session->id} aberta.");
    }

    public function show(Request $request, TableSession $session, MercadoPagoPointService $pointService)
    {
        abort_if($session->store_id !== $request->user()->store_id, 403);
        $session->load(['restaurantTable', 'waiter', 'openedBy', 'tickets.items', 'payments', 'store']);

        return Inertia::render('Tables/Show', [
            'session' => $session,
            'pointPaymentEnabled' => $pointService->assignedTerminal($request->user()->store, 'salao') !== null,
            'categories' => Category::query()
                ->where('store_id', $request->user()->store_id)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name']),
            'products' => Product::query()
                ->with(['complementGroups' => fn ($query) => $query->where('complement_groups.is_active', true)->with(['complements' => fn ($complements) => $complements->where('is_active', true)])])
                ->where('is_active', true)
                ->whereIn('channel', ['both', 'pos_only'])
                ->orderedByCategory()
                ->get(),
        ]);
    }

    public function updatePartySize(Request $request, TableSession $session): RedirectResponse
    {
        abort_if((int) $session->store_id !== (int) $request->user()->store_id, 403);
        abort_unless(in_array($session->status, [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING], true), 404);

        $validated = $request->validate([
            'party_size' => ['required', 'integer', 'min:1'],
        ]);

        $session->update([
            'party_size' => $validated['party_size'],
            'waiter_user_id' => $session->waiter_user_id ?? $request->user()->id,
        ]);

        return redirect()->back()->with('success', 'Quantidade de pessoas atualizada.');
    }

    public function submitTicket(Request $request, TableSession $session)
    {
        abort_if($session->store_id !== $request->user()->store_id, 403);
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['nullable', 'array'],
            'items.*.notes' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ]);

        $ticket = $this->service->submitTicket($session, $validated['items'], $validated['notes'] ?? null, (int) $request->user()->id);
        $ticket->load(['items', 'tableSession.restaurantTable', 'tableSession.waiter', 'tableSession.openedBy']);

        return redirect()
            ->back()
            ->with('success', "Pedido enviado à cozinha (#{$ticket->id}).")
            ->with('lastKitchenTicket', $ticket);
    }

    public function updateTicketStatus(Request $request, KitchenTicket $ticket)
    {
        abort_if($ticket->store_id !== $request->user()->store_id, 403);
        $validated = $request->validate([
            'status' => ['required', 'string'],
        ]);
        $this->service->updateTicketStatus($ticket, $validated['status'], (int) $request->user()->id);

        return redirect()->back();
    }

    public function close(Request $request, TableSession $session, PaymentOrchestrator $paymentOrchestrator)
    {
        abort_if($session->store_id !== $request->user()->store_id, 403);
        $validated = $request->validate([
            'payments' => ['required', 'array', 'min:1'],
            'payments.*.method' => ['required', 'string'],
            'payments.*.amount' => ['required', 'numeric', 'min:0'],
            'payments.*.reference' => ['nullable', 'string'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'tip' => ['nullable', 'numeric', 'min:0'],
            'customer_id' => ['nullable', 'integer'],
        ]);

        $order = $this->service->closeSession(
            $session,
            $validated['payments'],
            (float) ($validated['discount'] ?? 0),
            $validated['customer_id'] ?? null,
            (int) $request->user()->id,
            $paymentOrchestrator,
            (float) ($validated['tip'] ?? 0),
        );
        $order->load(['items', 'customer', 'store']);

        return redirect()
            ->route('tables.index')
            ->with('success', "Comanda fechada: {$order->code}")
            ->with('lastOrder', $order);
    }
}
