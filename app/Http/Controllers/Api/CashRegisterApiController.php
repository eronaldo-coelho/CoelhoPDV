<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CashMovement;
use App\Models\CashRegister;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CashRegisterApiController extends Controller
{
    public function index(Request $request)
    {
        $register = CashRegister::with(['user:id,name', 'movements'])->where('store_id', $request->user()->store_id)->where('status', 'open')->latest('opened_at')->first();
        $movements = $register?->movements ?? collect();
        $summary = $register ? [
            'opening_balance' => (float) $register->opening_balance,
            'cash_sales' => (float) $movements->where('type', 'sale')->where('payment_method', 'dinheiro')->sum('amount'),
            'pix_sales' => (float) $movements->where('type', 'sale')->where('payment_method', 'pix')->sum('amount'),
            'credit_sales' => (float) $movements->where('type', 'sale')->where('payment_method', 'credito')->sum('amount'),
            'debit_sales' => (float) $movements->where('type', 'sale')->where('payment_method', 'debito')->sum('amount'),
            'supplies' => (float) $movements->where('type', 'supply')->sum('amount'),
            'withdrawals' => (float) $movements->where('type', 'withdrawal')->sum('amount'),
        ] : null;
        if ($summary) {
            $summary['expected_cash_balance'] = round($summary['opening_balance'] + $summary['cash_sales'] + $summary['supplies'] - $summary['withdrawals'], 2);
        }
        $history = CashRegister::where('store_id', $request->user()->store_id)->where('status', 'closed')->latest('closed_at')->take(15)->get();

        return response()->json(['caixa_aberto' => $register, 'resumo' => $summary, 'historico' => $history]);
    }

    public function open(Request $request)
    {
        if (CashRegister::where('store_id', $request->user()->store_id)->where('status', 'open')->exists()) {
            return response()->json(['message' => 'Já existe um caixa aberto.'], 422);
        }
        $validated = $request->validate(['opening_balance' => ['required', 'numeric', 'min:0'], 'notes' => ['nullable', 'string', 'max:500']]);
        $register = DB::transaction(function () use ($validated, $request): CashRegister {
            $register = CashRegister::create(['store_id' => $request->user()->store_id, 'user_id' => $request->user()->id, 'status' => 'open', 'opening_balance' => $validated['opening_balance'], 'opened_at' => now('America/Sao_Paulo'), 'notes' => $validated['notes'] ?? null]);
            CashMovement::create(['store_id' => $register->store_id, 'cash_register_id' => $register->id, 'user_id' => $request->user()->id, 'type' => 'opening', 'payment_method' => 'dinheiro', 'amount' => $validated['opening_balance'], 'description' => 'Abertura de caixa (API)']);

            return $register;
        });

        return response()->json(['message' => 'Caixa aberto.', 'caixa' => $register], 201);
    }

    public function storeMovement(Request $request)
    {
        $register = CashRegister::where('store_id', $request->user()->store_id)->where('status', 'open')->latest('opened_at')->first();
        abort_unless($register, 422, 'Abra o caixa antes de registrar movimentações.');
        $validated = $request->validate(['type' => ['required', 'in:supply,withdrawal'], 'amount' => ['required', 'numeric', 'min:0.01'], 'description' => ['required', 'string', 'max:255']]);
        $movement = CashMovement::create(['store_id' => $register->store_id, 'cash_register_id' => $register->id, 'user_id' => $request->user()->id, 'type' => $validated['type'], 'payment_method' => 'dinheiro', 'amount' => $validated['amount'], 'description' => $validated['description']]);

        return response()->json(['message' => 'Movimento registrado.', 'movimento' => $movement], 201);
    }

    public function close(Request $request)
    {
        $register = CashRegister::with('movements')->where('store_id', $request->user()->store_id)->where('status', 'open')->latest('opened_at')->first();
        abort_unless($register, 422, 'Nenhum caixa aberto para fechar.');
        $validated = $request->validate(['closing_balance' => ['required', 'numeric', 'min:0'], 'notes' => ['nullable', 'string', 'max:500']]);
        $movements = $register->movements;
        $expected = round((float) $register->opening_balance + (float) $movements->where('type', 'sale')->where('payment_method', 'dinheiro')->sum('amount') + (float) $movements->where('type', 'supply')->sum('amount') - (float) $movements->where('type', 'withdrawal')->sum('amount'), 2);
        DB::transaction(function () use ($register, $expected, $validated, $request): void {
            $register->update(['status' => 'closed', 'expected_balance' => $expected, 'closing_balance' => $validated['closing_balance'], 'difference' => round((float) $validated['closing_balance'] - $expected, 2), 'closed_at' => now('America/Sao_Paulo'), 'notes' => $validated['notes'] ?? $register->notes]);
            CashMovement::create(['store_id' => $register->store_id, 'cash_register_id' => $register->id, 'user_id' => $request->user()->id, 'type' => 'closing', 'payment_method' => 'dinheiro', 'amount' => $validated['closing_balance'], 'description' => 'Fechamento de caixa (API)']);
        });

        return response()->json(['message' => 'Caixa fechado.', 'caixa' => $register->fresh('movements')]);
    }
}
