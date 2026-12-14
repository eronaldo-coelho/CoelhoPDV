<?php

namespace App\Http\Controllers\CashRegister;

use App\Http\Controllers\Controller;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Services\ActivityLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CashRegisterController extends Controller
{
    public function index(Request $request): Response
    {
        CashRegister::ensureOpenForStore($request->user()?->store, $request->user()?->id);

        $activeRegister = CashRegister::with(['user', 'movements.user', 'movements.order'])
            ->where('status', 'open')
            ->latest('opened_at')
            ->first();

        $summary = null;
        if ($activeRegister) {
            $movements = $activeRegister->movements;
            $sales = $movements->where('type', 'sale');

            $cashSales = (float) $sales->where('payment_method', 'dinheiro')->sum('amount');
            $pixSales = (float) $sales->where('payment_method', 'pix')->sum('amount');
            $creditSales = (float) $sales->where('payment_method', 'credito')->sum('amount');
            $debitSales = (float) $sales->where('payment_method', 'debito')->sum('amount');
            $supplies = (float) $movements->where('type', 'supply')->sum('amount');
            $withdrawals = (float) $movements->where('type', 'withdrawal')->sum('amount');

            $expectedCashBalance = round(
                (float) $activeRegister->opening_balance + $cashSales + $supplies - $withdrawals,
                2
            );

            $summary = [
                'opening_balance' => (float) $activeRegister->opening_balance,
                'cash_sales' => $cashSales,
                'pix_sales' => $pixSales,
                'credit_sales' => $creditSales,
                'debit_sales' => $debitSales,
                'total_sales' => round($cashSales + $pixSales + $creditSales + $debitSales, 2),
                'supplies' => $supplies,
                'withdrawals' => $withdrawals,
                'expected_cash_balance' => $expectedCashBalance,
            ];
        }

        $history = CashRegister::with('user')
            ->where('status', 'closed')
            ->latest('closed_at')
            ->take(15)
            ->get();

        $store = $request->user()?->store;

        return Inertia::render('CashRegister/Index', [
            'activeRegister' => $activeRegister,
            'summary' => $summary,
            'history' => $history,
            'storeHours' => [
                'is_open_now' => $store?->isOpenNow() ?? true,
                'enforce_opening_hours' => (bool) ($store?->enforce_opening_hours ?? false),
                'opening_hours' => $store?->opening_hours,
            ],
        ]);
    }

    public function open(Request $request): RedirectResponse
    {
        $store = $request->user()?->store;
        if ($store && ! $store->isOpenNow()) {
            return back()->with('error', 'Fora do horário de funcionamento configurado para a loja. Ajuste em Minha Loja se necessário.');
        }

        $existing = CashRegister::where('status', 'open')->first();
        if ($existing) {
            return back()->with('error', 'Já existe um caixa aberto no momento.');
        }

        $validated = $request->validate([
            'opening_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        DB::transaction(function () use ($validated, $request) {
            $register = CashRegister::create([
                'user_id' => $request->user()?->id,
                'status' => 'open',
                'opening_balance' => $validated['opening_balance'],
                'opened_at' => now('America/Sao_Paulo'),
                'notes' => $validated['notes'] ?? null,
            ]);

            CashMovement::create([
                'cash_register_id' => $register->id,
                'user_id' => $request->user()?->id,
                'type' => 'opening',
                'payment_method' => 'dinheiro',
                'amount' => $validated['opening_balance'],
                'description' => 'Abertura de caixa (Fundo de troco)',
            ]);
        });

        return back()->with('success', 'Caixa aberto com sucesso!');
    }

    public function storeMovement(Request $request): RedirectResponse
    {
        $register = CashRegister::where('status', 'open')->latest('opened_at')->first();
        if (! $register) {
            return back()->with('error', 'Abra o caixa antes de registrar movimentações.');
        }

        $validated = $request->validate([
            'type' => ['required', 'in:supply,withdrawal'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'description' => ['required', 'string', 'max:255'],
        ]);

        CashMovement::create([
            'cash_register_id' => $register->id,
            'user_id' => $request->user()?->id,
            'type' => $validated['type'],
            'payment_method' => 'dinheiro',
            'amount' => $validated['amount'],
            'description' => $validated['description'],
        ]);

        $label = $validated['type'] === 'supply' ? 'Suprimento' : 'Sangria';

        return back()->with('success', "{$label} registrado com sucesso!");
    }

    public function close(Request $request, ActivityLogger $audit): RedirectResponse
    {
        $register = CashRegister::with('movements')
            ->where('status', 'open')
            ->latest('opened_at')
            ->first();

        if (! $register) {
            return back()->with('error', 'Nenhum caixa aberto para fechar.');
        }

        $validated = $request->validate([
            'closing_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $cashSales = (float) $register->movements
            ->where('type', 'sale')
            ->where('payment_method', 'dinheiro')
            ->sum('amount');
        $supplies = (float) $register->movements->where('type', 'supply')->sum('amount');
        $withdrawals = (float) $register->movements->where('type', 'withdrawal')->sum('amount');

        $expectedBalance = round((float) $register->opening_balance + $cashSales + $supplies - $withdrawals, 2);
        $closingBalance = round((float) $validated['closing_balance'], 2);
        $difference = round($closingBalance - $expectedBalance, 2);

        DB::transaction(function () use ($register, $expectedBalance, $closingBalance, $difference, $validated, $request, $audit): void {
            $before = [
                'status' => $register->status,
                'expected_balance' => (float) $expectedBalance,
                'closing_balance' => null,
            ];
            $register->update([
                'status' => 'closed',
                'expected_balance' => $expectedBalance,
                'closing_balance' => $closingBalance,
                'difference' => $difference,
                'closed_at' => now('America/Sao_Paulo'),
                'notes' => $validated['notes'] ?? $register->notes,
            ]);

            CashMovement::create([
                'cash_register_id' => $register->id,
                'user_id' => $request->user()?->id,
                'type' => 'closing',
                'payment_method' => 'dinheiro',
                'amount' => $closingBalance,
                'description' => 'Fechamento de caixa',
            ]);

            $audit->record(
                $request,
                'cash_register.closed',
                $register,
                'Fechou o caixa #'.$register->id,
                $before,
                [
                    'status' => $register->status,
                    'expected_balance' => (float) $register->expected_balance,
                    'closing_balance' => (float) $register->closing_balance,
                    'difference' => (float) $register->difference,
                ],
            );
        });

        return back()->with('success', 'Caixa fechado com sucesso!');
    }
}
