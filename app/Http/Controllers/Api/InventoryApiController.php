<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\ProductResource;
use App\Models\Product;
use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryApiController extends Controller
{
    public function index(Request $request)
    {
        $query = Product::query()->where('store_id', $request->user()->store_id)->orderedByCategory();

        if ($search = $request->query('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('barcode', $search)->orWhere('sku', $search));
        }

        if ($request->boolean('low_stock')) {
            $query->where('track_stock', true)->whereColumn('stock_quantity', '<=', 'min_stock');
        }

        $products = $query->paginate(min(max((int) $request->query('per_page', 20), 1), 100));

        return response()->json([
            'data' => ProductResource::collection($products->items()),
            'meta' => [
                'current_page' => $products->currentPage(),
                'per_page' => $products->perPage(),
                'total' => $products->total(),
                'last_page' => $products->lastPage(),
            ],
        ]);
    }

    public function storeMovement(Request $request, int $id)
    {
        $product = Product::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($product, 404);

        $validated = $request->validate([
            'type' => ['required', 'in:in,out,adjustment'],
            'quantity' => ['required', 'integer', 'min:1'],
            'reason' => ['nullable', 'string', 'max:200'],
        ]);

        $movement = DB::transaction(function () use ($product, $validated, $request) {
            $locked = Product::lockForUpdate()->findOrFail($product->id);
            $previous = (int) $locked->stock_quantity;
            $qty = (int) $validated['quantity'];

            if ($validated['type'] === 'in') {
                $newStock = $previous + $qty;
                $delta = $qty;
            } elseif ($validated['type'] === 'out') {
                $newStock = max(0, $previous - $qty);
                $delta = -($previous - $newStock);
            } else {
                $newStock = $qty;
                $delta = $qty - $previous;
            }

            $locked->update(['stock_quantity' => $newStock]);

            return StockMovement::create([
                'store_id' => $locked->store_id,
                'product_id' => $locked->id,
                'type' => $validated['type'],
                'quantity' => $delta,
                'previous_stock' => $previous,
                'new_stock' => $newStock,
                'reason' => $validated['reason'] ?? 'Movimentação via API',
                'reference' => 'API',
                'user_id' => $request->user()->id,
            ]);
        });

        return response()->json([
            'message' => 'Estoque atualizado com sucesso.',
            'produto' => new ProductResource($product->refresh()),
            'movimentacao' => $movement,
        ]);
    }
}
