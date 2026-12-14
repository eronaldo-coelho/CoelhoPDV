<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Purchase;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PurchaseReceivingService
{
    public function receive(Purchase $purchase, int $storeId, ?int $userId): Purchase
    {
        return DB::transaction(function () use ($purchase, $storeId, $userId): Purchase {
            $lockedPurchase = Purchase::withoutGlobalScope('store')
                ->where('store_id', $storeId)
                ->lockForUpdate()
                ->findOrFail($purchase->id);

            if ($lockedPurchase->status === 'received') {
                return $lockedPurchase->load(['supplier', 'items.product']);
            }

            if ($lockedPurchase->status !== 'draft') {
                throw ValidationException::withMessages(['purchase' => 'Somente compras em rascunho podem ser recebidas.']);
            }

            $items = $lockedPurchase->items()->orderBy('id')->get();
            if ($items->isEmpty()) {
                throw ValidationException::withMessages(['purchase' => 'A compra não possui itens para receber.']);
            }

            foreach ($items as $item) {
                $product = Product::withoutGlobalScope('store')
                    ->where('store_id', $storeId)
                    ->lockForUpdate()
                    ->find($item->product_id);

                if (! $product) {
                    throw ValidationException::withMessages(['purchase' => 'Um produto da compra não pertence mais a esta loja.']);
                }

                $previousStock = (int) $product->stock_quantity;
                $quantity = (int) $item->quantity;
                $newStock = $previousStock + $quantity;

                $product->update([
                    'stock_quantity' => $newStock,
                    'cost_price' => $item->unit_cost,
                ]);

                StockMovement::create([
                    'store_id' => $storeId,
                    'product_id' => $product->id,
                    'type' => 'in',
                    'quantity' => $quantity,
                    'previous_stock' => $previousStock,
                    'new_stock' => $newStock,
                    'reason' => 'Recebimento de compra',
                    'reference' => 'COMPRA-'.$lockedPurchase->id,
                    'user_id' => $userId,
                ]);
            }

            $lockedPurchase->update(['status' => 'received', 'received_at' => now()]);

            return $lockedPurchase->fresh(['supplier', 'items.product']);
        });
    }
}
