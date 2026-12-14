<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\KitchenTicket;
use App\Services\TableSessionService;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class KitchenApiController extends Controller
{
    public function index(Request $request)
    {
        $tickets = KitchenTicket::query()
            ->where('store_id', $request->user()->store_id)
            ->whereIn('status', [KitchenTicket::STATUS_QUEUED, KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_READY])
            ->with(['tableSession:id,restaurant_table_id', 'tableSession.restaurantTable:id,name', 'order.customer:id,name', 'items'])
            ->orderBy('priority')
            ->orderBy('submitted_at')
            ->get();

        return response()->json(['pedidos_cozinha' => $tickets]);
    }

    public function updateStatus(Request $request, int $id, TableSessionService $service)
    {
        $ticket = KitchenTicket::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($ticket, 404);
        $validated = $request->validate([
            'status' => ['required', Rule::in([KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_READY, KitchenTicket::STATUS_SERVED, KitchenTicket::STATUS_CANCELLED])],
        ]);

        return response()->json(['message' => 'Pedido atualizado.', 'pedido' => $service->updateTicketStatus($ticket, $validated['status'], (int) $request->user()->id)->loadMissing(['items', 'tableSession.restaurantTable', 'order.customer'])]);
    }
}
