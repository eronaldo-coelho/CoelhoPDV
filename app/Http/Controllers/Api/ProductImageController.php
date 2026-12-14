<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\ProductImageResource;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ProductImageController extends Controller
{
    /** Máximo de fotos por produto. */
    public const MAX_IMAGES = 5;

    /**
     * Adiciona uma foto ao produto (máximo de 5 por produto).
     *
     * Recebe multipart/form-data com o campo 'imagem' (ou 'image').
     */
    public function store(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $product = Product::where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $product) {
            return response()->json([
                'message' => 'Produto não encontrado na sua loja.',
                'exists' => false,
            ], 404);
        }

        $already = ProductImage::where('product_id', $product->id)->count();
        if ($already >= self::MAX_IMAGES) {
            return response()->json([
                'message' => 'Limite de '.self::MAX_IMAGES.' fotos por produto atingido.',
            ], 422);
        }

        $file = $request->file('imagem') ?? $request->file('image');
        if (! $file) {
            return response()->json(['message' => 'Informe o arquivo de imagem no campo "imagem".'], 422);
        }

        $validated = $request->validate([
            'imagem' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'is_primary' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ], [
            'imagem.image' => 'O arquivo enviado não é uma imagem válida.',
            'imagem.mimes' => 'Formatos permitidos: jpg, jpeg, png, webp.',
            'imagem.max' => 'A imagem deve ter no máximo 4 MB.',
            'image.image' => 'O arquivo enviado não é uma imagem válida.',
            'image.mimes' => 'Formatos permitidos: jpg, jpeg, png, webp.',
            'image.max' => 'A imagem deve ter no máximo 4 MB.',
        ]);

        $path = $file->store('product_images', 'public');

        $isPrimary = $already === 0 || $request->boolean('is_primary', false);

        $image = ProductImage::create([
            'store_id' => $storeId,
            'product_id' => $product->id,
            'image_path' => $path,
            'is_primary' => $isPrimary,
            'sort_order' => (int) $request->input('sort_order', $already + 1),
        ]);

        // A foto principal também ocupa a primeira posição da galeria.
        if ($image->is_primary) {
            DB::transaction(function () use ($product, $image): void {
                $others = ProductImage::where('product_id', $product->id)
                    ->where('id', '!=', $image->id)
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->get();
                $image->update(['sort_order' => 0]);
                foreach ($others as $index => $other) {
                    $other->update(['is_primary' => false, 'sort_order' => $index + 1]);
                }
                $product->update(['image_path' => $image->image_path]);
            });
        }

        return response()->json([
            'message' => 'Imagem adicionada com sucesso.',
            'imagem' => new ProductImageResource($image->load('product')),
        ], 201);
    }

    /**
     * Remove uma foto de produto.
     */
    public function destroy(Request $request, ProductImage $image)
    {
        $storeId = $request->user()->store_id;
        if ((int) $image->store_id !== (int) $storeId) {
            return response()->json(['message' => 'Imagem não pertence à sua loja.'], 403);
        }

        $product = $image->product;
        $wasPrimary = $image->is_primary;
        DB::transaction(function () use ($image, $product, $wasPrimary): void {
            $image->delete();
            $remaining = ProductImage::where('product_id', $image->product_id)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();

            foreach ($remaining as $index => $other) {
                $other->update([
                    'is_primary' => $wasPrimary ? $index === 0 : $other->is_primary,
                    'sort_order' => $index,
                ]);
            }

            if ($wasPrimary || $product->image_path === $image->image_path) {
                $product->update(['image_path' => $remaining->first()?->image_path]);
            }
        });
        if ($image->image_path) {
            Storage::disk('public')->delete($image->image_path);
        }

        return response()->json(['message' => 'Imagem removida com sucesso.']);
    }

    /**
     * Define uma foto como principal do produto (desmarca as outras).
     */
    public function setPrimary(Request $request, ProductImage $image)
    {
        $storeId = $request->user()->store_id;
        if ((int) $image->store_id !== (int) $storeId) {
            return response()->json(['message' => 'Imagem não pertence à sua loja.'], 403);
        }

        DB::transaction(function () use ($image): void {
            $others = ProductImage::where('product_id', $image->product_id)
                ->where('id', '!=', $image->id)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();
            $image->update(['is_primary' => true, 'sort_order' => 0]);
            foreach ($others as $index => $other) {
                $other->update(['is_primary' => false, 'sort_order' => $index + 1]);
            }
            $image->product()->update(['image_path' => $image->image_path]);
        });

        return response()->json([
            'message' => 'Imagem definida como principal.',
            'imagem' => new ProductImageResource($image->load('product')),
        ]);
    }
}
