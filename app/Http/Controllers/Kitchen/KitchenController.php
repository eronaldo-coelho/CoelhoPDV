<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Models\KitchenTicket;
use App\Models\StorePrinterConfig;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class KitchenController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $request->user()->store_id;
        $tickets = KitchenTicket::query()
            ->where('store_id', $storeId)
            ->whereIn('status', [KitchenTicket::STATUS_QUEUED, KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_READY])
            ->with(['tableSession.restaurantTable', 'tableSession.waiter', 'order.customer', 'items'])
            ->orderBy('priority')
            ->orderBy('submitted_at')
            ->get();

        return Inertia::render('Kitchen/Index', ['tickets' => $tickets]);
    }

    public function updateAutoPrint(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
        ]);

        StorePrinterConfig::updateOrCreate(
            ['store_id' => $request->user()->store_id],
            ['auto_print' => $validated['enabled']],
        );

        return back()->with('success', 'Auto-impressão da cozinha atualizada.');
    }
}
