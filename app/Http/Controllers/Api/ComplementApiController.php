<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ComplementGroup;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ComplementApiController extends Controller
{
    public function index(Request $request)
    {
        $groups = ComplementGroup::where('store_id', $request->user()->store_id)->with(['complements.images', 'products:id,name,price'])->orderBy('sort_order')->orderBy('name')->get();

        return response()->json(['complementos' => $groups]);
    }

    public function store(Request $request)
    {
        $validated = $this->validateGroup($request, $request->user()->store_id);
        $group = DB::transaction(function () use ($validated, $request): ComplementGroup {
            $group = ComplementGroup::create([
                'store_id' => $request->user()->store_id,
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'is_required' => $validated['is_required'],
                'min_choices' => $validated['is_required'] ? max(1, $validated['min_choices']) : $validated['min_choices'],
                'max_choices' => max($validated['min_choices'], $validated['max_choices']),
                'is_active' => $validated['is_active'] ?? true,
            ]);
            $group->products()->sync($validated['product_ids'] ?? []);
            foreach ($validated['complements'] ?? [] as $index => $item) {
                $group->complements()->create(['store_id' => $group->store_id, 'product_id' => $item['product_id'] ?: null, 'name' => $item['name'], 'description' => $item['description'] ?? null, 'price' => $item['price'] ?? 0, 'is_active' => $item['is_active'] ?? true, 'sort_order' => $index]);
            }

            return $group->load(['complements', 'products']);
        });

        return response()->json(['message' => 'Grupo criado.', 'grupo' => $group], 201);
    }

    public function update(Request $request, int $id)
    {
        $group = ComplementGroup::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($group, 404);
        $validated = $this->validateGroup($request, $request->user()->store_id);
        DB::transaction(function () use ($group, $validated): void {
            $group->update([
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'is_required' => $validated['is_required'],
                'min_choices' => $validated['is_required'] ? max(1, $validated['min_choices']) : $validated['min_choices'],
                'max_choices' => max($validated['min_choices'], $validated['max_choices']),
                'is_active' => $validated['is_active'] ?? true,
            ]);
            $group->products()->sync($validated['product_ids'] ?? []);
            $kept = [];
            foreach ($validated['complements'] ?? [] as $index => $item) {
                $complement = ! empty($item['id']) ? $group->complements()->find($item['id']) : null;
                if ($complement) {
                    $complement->update(['product_id' => $item['product_id'] ?: null, 'name' => $item['name'], 'description' => $item['description'] ?? null, 'price' => $item['price'] ?? 0, 'is_active' => $item['is_active'] ?? true, 'sort_order' => $index]);
                } else {
                    $complement = $group->complements()->create(['store_id' => $group->store_id, 'product_id' => $item['product_id'] ?: null, 'name' => $item['name'], 'description' => $item['description'] ?? null, 'price' => $item['price'] ?? 0, 'is_active' => $item['is_active'] ?? true, 'sort_order' => $index]);
                }
                $kept[] = $complement->id;
            }
            $group->complements()->whereNotIn('id', $kept)->delete();
        });

        return response()->json(['message' => 'Grupo atualizado.', 'grupo' => $group->fresh(['complements', 'products'])]);
    }

    public function destroy(Request $request, int $id)
    {
        $group = ComplementGroup::where('store_id', $request->user()->store_id)->find($id);
        abort_unless($group, 404);
        $group->delete();

        return response()->json(['message' => 'Grupo removido.']);
    }

    private function validateGroup(Request $request, int $storeId): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_required' => ['required', 'boolean'],
            'min_choices' => ['required', 'integer', 'min:0', 'max:50'],
            'max_choices' => ['required', 'integer', 'min:1', 'max:50'],
            'is_active' => ['sometimes', 'boolean'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', Rule::exists('products', 'id')->where('store_id', $storeId)],
            'complements' => ['nullable', 'array'],
            'complements.*.id' => ['nullable', 'integer'],
            'complements.*.product_id' => ['nullable', 'integer', Rule::exists('products', 'id')->where('store_id', $storeId)],
            'complements.*.name' => ['required', 'string', 'max:255'],
            'complements.*.description' => ['nullable', 'string', 'max:255'],
            'complements.*.price' => ['required', 'numeric', 'min:0'],
            'complements.*.is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
