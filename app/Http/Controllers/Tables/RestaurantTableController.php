<?php

namespace App\Http\Controllers\Tables;

use App\Http\Controllers\Controller;
use App\Models\RestaurantTable;
use Illuminate\Http\Request;

class RestaurantTableController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'seats' => ['nullable', 'integer', 'min:1', 'max:100'],
            'notes' => ['nullable', 'string'],
        ]);

        RestaurantTable::create([
            'store_id' => $request->user()->store_id,
            'name' => $validated['name'],
            'seats' => $validated['seats'] ?? 4,
            'notes' => $validated['notes'] ?? null,
            'status' => 'active',
        ]);

        return redirect()->route('tables.index')->with('success', 'Mesa criada.');
    }

    public function update(Request $request, RestaurantTable $table)
    {
        abort_if($table->store_id !== $request->user()->store_id, 403);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:50'],
            'seats' => ['required', 'integer', 'min:1', 'max:100'],
            'status' => ['required', 'in:active,inactive'],
        ]);
        $table->update($validated);

        return redirect()->route('tables.index')->with('success', 'Mesa atualizada.');
    }

    public function destroy(Request $request, RestaurantTable $table)
    {
        abort_if($table->store_id !== $request->user()->store_id, 403);

        if ($table->activeSession()->exists()) {
            return redirect()
                ->route('tables.index')
                ->with('error', 'Não é possível excluir uma mesa ocupada. Feche a comanda antes de removê-la.');
        }

        $table->delete();

        return redirect()->route('tables.index')->with('success', 'Mesa removida.');
    }
}
