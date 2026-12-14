<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\Supplier;
use App\Services\ActivityLogger;
use App\Services\PurchaseReceivingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PurchasingController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('Purchasing/Index', [
            'suppliers' => Supplier::query()->orderBy('name')->get(),
            'products' => Product::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'sku', 'stock_quantity', 'cost_price']),
            'purchases' => Purchase::query()->with(['supplier:id,name', 'user:id,name', 'items.product:id,name'])
                ->orderByDesc('created_at')->orderByDesc('id')->paginate(15),
        ]);
    }

    public function storeSupplier(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'document' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        Supplier::create([...$validated, 'store_id' => $request->user()->store_id, 'is_active' => true]);

        return back()->with('success', 'Fornecedor cadastrado.');
    }

    public function updateSupplier(Request $request, Supplier $supplier): RedirectResponse
    {
        abort_unless((int) $supplier->store_id === (int) $request->user()->store_id, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'document' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['required', 'boolean'],
        ]);

        $supplier->update($validated);

        return back()->with('success', 'Fornecedor atualizado.');
    }

    public function destroySupplier(Request $request, Supplier $supplier): RedirectResponse
    {
        abort_unless((int) $supplier->store_id === (int) $request->user()->store_id, 404);
        $supplier->update(['is_active' => false]);

        return back()->with('success', 'Fornecedor desativado; documentos históricos foram preservados.');
    }

    public function storePurchase(Request $request): RedirectResponse
    {
        $storeId = (int) $request->user()->store_id;
        $validated = $request->validate([
            'supplier_id' => ['required', Rule::exists('suppliers', 'id')->where('store_id', $storeId)->where('is_active', true)],
            'document_number' => ['nullable', 'string', 'max:80'],
            'purchased_at' => ['required', 'date'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product_id' => ['required', 'integer', 'distinct'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000000'],
            'items.*.unit_cost' => ['required', 'numeric', 'min:0', 'max:99999999'],
        ]);

        $productIds = collect($validated['items'])->pluck('product_id')->unique();
        $products = Product::query()->where('store_id', $storeId)->whereIn('id', $productIds)->get()->keyBy('id');
        if ($products->count() !== $productIds->count()) {
            return back()->withErrors(['items' => 'Um ou mais produtos não pertencem a esta loja.']);
        }

        DB::transaction(function () use ($validated, $storeId, $request): void {
            $total = collect($validated['items'])->sum(fn (array $item): float => round((int) $item['quantity'] * (float) $item['unit_cost'], 2));
            $purchase = Purchase::create([
                'store_id' => $storeId,
                'supplier_id' => $validated['supplier_id'],
                'user_id' => $request->user()->id,
                'document_number' => $validated['document_number'] ?? null,
                'purchased_at' => $validated['purchased_at'],
                'status' => 'draft',
                'total' => $total,
            ]);

            foreach ($validated['items'] as $item) {
                $lineTotal = round((int) $item['quantity'] * (float) $item['unit_cost'], 2);
                $purchase->items()->create([
                    'product_id' => $item['product_id'],
                    'quantity' => $item['quantity'],
                    'unit_cost' => $item['unit_cost'],
                    'total_cost' => $lineTotal,
                ]);
            }
        });

        return back()->with('success', 'Entrada salva como rascunho. O estoque só muda após receber a compra.');
    }

    public function receive(Request $request, Purchase $purchase, PurchaseReceivingService $receiving, ActivityLogger $audit): RedirectResponse
    {
        abort_unless((int) $purchase->store_id === (int) $request->user()->store_id, 404);
        $received = DB::transaction(function () use ($request, $purchase, $receiving, $audit): Purchase {
            $lockedPurchase = Purchase::query()->lockForUpdate()->findOrFail($purchase->id);
            $alreadyReceived = $lockedPurchase->status === 'received';
            $before = ['status' => $lockedPurchase->status];
            $received = $receiving->receive($lockedPurchase, (int) $request->user()->store_id, $request->user()->id);

            if (! $alreadyReceived) {
                $audit->record($request, 'purchase.received', $received, 'Recebeu compra #'.$received->id, $before, ['status' => $received->status]);
            }

            return $received;
        });

        return back()->with('success', "Compra #{$received->id} recebida; estoque e custo atualizados.");
    }
}
