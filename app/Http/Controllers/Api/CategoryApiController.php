<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class CategoryApiController extends Controller
{
    /**
     * Retorna todas as categorias ativas da loja do usuário autenticado.
     */
    public function index(Request $request)
    {
        $storeId = $request->user()->store_id;

        $query = Category::where('store_id', $storeId);

        if (! $request->boolean('all')) {
            $query->where('is_active', true);
        }

        $categories = $query->orderBy('sort_order')->orderBy('name')->get();

        return response()->json([
            'categorias' => $categories,
        ]);
    }

    /**
     * Retorna uma categoria específica da loja do usuário autenticado.
     */
    public function show(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $category = Category::where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $category) {
            return response()->json([
                'message' => 'Categoria não encontrada na sua loja.',
                'exists' => false,
            ], 404);
        }

        return response()->json([
            'exists' => true,
            'categoria' => $category,
        ]);
    }

    /*
     * Cria uma categoria da loja do usuário autenticado.
     *
     * Recebe: { name: string, is_active: boolean }
     */
    public function create(Request $request)
    {
        $storeId = $request->user()->store_id;

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'is_active' => ['required', 'boolean'],
        ]);

        $category = new Category;
        $category->store_id = $storeId;
        $category->name = $validated['name'];
        $category->slug = Str::slug($validated['name']).'-'.$storeId.'-'.Str::random(3);
        $category->is_active = $validated['is_active'];
        $category->save();

        return response()->json([
            'message' => 'Categoria criada com sucesso.',
            'categoria' => $category,
        ], 201);
    }

    /**
     * Atualiza uma categoria da loja do usuário autenticado.
     *
     * Recebe: { name: string, is_active: boolean }
     */
    public function update(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $category = Category::where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $category) {
            return response()->json([
                'message' => 'Categoria não encontrada na sua loja.',
                'exists' => false,
            ], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'is_active' => ['required', 'boolean'],
        ]);

        $category->name = $validated['name'];
        $category->is_active = $validated['is_active'];
        $category->save();

        return response()->json([
            'message' => 'Categoria atualizada com sucesso.',
            'categoria' => $category,
        ]);
    }

    /**
     * Exclui uma categoria da loja. Produtos vinculados ficam sem categoria.
     */
    public function destroy(Request $request, int $id)
    {
        $storeId = $request->user()->store_id;

        $category = Category::where('store_id', $storeId)
            ->where('id', $id)
            ->first();

        if (! $category) {
            return response()->json([
                'message' => 'Categoria não encontrada na sua loja.',
                'exists' => false,
            ], 404);
        }

        $name = $category->name;

        Product::where('category_id', $category->id)->update(['category_id' => null]);
        $category->delete();

        return response()->json([
            'message' => "Categoria {$name} excluída com sucesso.",
        ]);
    }
}
