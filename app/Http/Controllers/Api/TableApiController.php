<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\RestaurantTable;
use App\Models\TableSession;
use App\Models\User;
use App\Services\Payments\PaymentOrchestrator;
use App\Services\TableSessionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TableApiController extends Controller
{
    public function index(Request $request)
    {
        $storeId = (int) $request->user()->store_id;
        $tables = RestaurantTable::query()->where('store_id', $storeId)->orderBy('sort_order')->orderBy('name')->get();
        $sessions = TableSession::query()->where('store_id', $storeId)
            ->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING])
            ->with(['restaurantTable:id,name,seats', 'waiter:id,name', 'tickets.items'])
            ->get();

        return response()->json(['mesas' => $tables, 'sessoes_abertas' => $sessions]);
    }

    public function storeTable(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'seats' => ['nullable', 'integer', 'min:1', 'max:100'],
            'notes' => ['nullable', 'string'],
        ]);
        $table = RestaurantTable::create([
            'store_id' => $request->user()->store_id,
            'name' => $validated['name'],
            'seats' => $validated['seats'] ?? 4,
            'notes' => $validated['notes'] ?? null,
            'status' => 'active',
        ]);

        return response()->json(['message' => 'Mesa criada.', 'mesa' => $table], 201);
    }

    public function updateTable(Request $request, int $id)
    {
        $table = RestaurantTable::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($table, 404);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'seats' => ['required', 'integer', 'min:1', 'max:100'],
            'status' => ['required', Rule::in(['active', 'inactive'])],
        ]);
        $table->update($validated);

        return response()->json(['message' => 'Mesa atualizada.', 'mesa' => $table]);
    }

    public function destroyTable(Request $request, int $id)
    {
        $table = RestaurantTable::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($table, 404);
        if ($table->activeSession()->exists()) {
            return response()->json(['message' => 'Não é possível excluir uma mesa ocupada.'], 422);
        }
        $table->delete();

        return response()->json(['message' => 'Mesa removida.']);
    }

    public function storeSession(Request $request, TableSessionService $service)
    {
        $validated = $request->validate([
            'restaurant_table_id' => ['required', 'integer', Rule::exists('restaurant_tables', 'id')->where('store_id', $request->user()->store_id)],
            'waiter_user_id' => ['nullable', 'integer'],
            'party_size' => ['nullable', 'integer', 'min:1'],
            'notes' => ['nullable', 'string'],
        ]);
        $user = $request->user();
        if (! empty($validated['waiter_user_id'])) {
            $waiter = User::query()
                ->where('store_id', $user->store_id)
                ->with(['roleRelation', 'store.plan'])
                ->find($validated['waiter_user_id']);
            abort_unless($waiter?->hasPermission('garcom'), 422);
        }
        $session = $service->openSession((int) $user->store_id, (int) $validated['restaurant_table_id'], isset($validated['waiter_user_id']) ? (int) $validated['waiter_user_id'] : (int) $user->id, (int) ($validated['party_size'] ?? 1), $validated['notes'] ?? null, (int) $user->id);

        return response()->json(['message' => 'Comanda aberta.', 'sessao' => $session->load(['restaurantTable', 'waiter'])], 201);
    }

    public function showSession(Request $request, int $id)
    {
        $session = TableSession::where('store_id', $request->user()->store_id)->with(['restaurantTable', 'waiter', 'openedBy', 'tickets.items', 'payments'])->find($id);
        abort_unless($session, 404);

        return response()->json(['sessao' => $session]);
    }

    public function updatePartySize(Request $request, int $id)
    {
        $session = TableSession::where('store_id', $request->user()->store_id)
            ->whereIn('status', [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING])
            ->find($id);
        abort_unless($session, 404);
        $validated = $request->validate(['party_size' => ['required', 'integer', 'min:1', 'max:100']]);
        $session->update([
            'party_size' => $validated['party_size'],
            'waiter_user_id' => $session->waiter_user_id ?? $request->user()->id,
        ]);

        return response()->json(['message' => 'Quantidade de pessoas atualizada.', 'sessao' => $session->fresh(['restaurantTable', 'waiter'])]);
    }

    public function submitTicket(Request $request, int $id, TableSessionService $service)
    {
        $session = TableSession::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($session, 404);
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['nullable', 'array'],
            'items.*.notes' => ['nullable', 'string'],
            'notes' => ['nullable', 'string'],
        ]);
        $ticket = $service->submitTicket($session, $validated['items'], $validated['notes'] ?? null, (int) $request->user()->id);

        return response()->json(['message' => 'Pedido enviado.', 'pedido' => $ticket], 201);
    }

    public function closeSession(Request $request, int $id, TableSessionService $service, PaymentOrchestrator $paymentOrchestrator)
    {
        $session = TableSession::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($session, 404);
        $validated = $request->validate([
            'payments' => ['required', 'array', 'min:1'],
            'payments.*.method' => ['required', Rule::in(['pix', 'credito', 'debito', 'dinheiro'])],
            'payments.*.amount' => ['required', 'numeric', 'min:0'],
            'payments.*.reference' => ['nullable', 'string'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'tip' => ['nullable', 'numeric', 'min:0'],
            'customer_id' => ['nullable', Rule::exists('customers', 'id')->where('store_id', $request->user()->store_id)],
        ]);
        $order = $service->closeSession(
            $session,
            $validated['payments'],
            (float) ($validated['discount'] ?? 0),
            $validated['customer_id'] ?? null,
            (int) $request->user()->id,
            $paymentOrchestrator,
            (float) ($validated['tip'] ?? 0),
        );

        return response()->json(['message' => 'Comanda fechada.', 'venda' => $order], 201);
    }
}
