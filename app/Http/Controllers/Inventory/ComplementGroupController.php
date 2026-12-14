<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Complement;
use App\Models\ComplementGroup;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ComplementGroupController extends Controller
{
    public function index(): Response
    {
        $groups = ComplementGroup::with(['complements.product:id,name,price'])
            ->withCount('products')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        $products = Product::where('is_active', true)
            ->orderedByCategory()
            ->get(['id', 'name', 'price']);

        return Inertia::render('Inventory/Complements', [
            'groups' => $groups,
            'products' => $products,
        ]);
    }

    public function create(): Response
    {
        $products = Product::where('is_active', true)
            ->orderedByCategory()
            ->get(['id', 'name', 'price']);

        return Inertia::render('Inventory/CreateComplementGroup', [
            'products' => $products,
        ]);
    }

    public function edit(ComplementGroup $complementGroup): Response
    {
        $products = Product::where('is_active', true)
            ->orderedByCategory()
            ->get(['id', 'name', 'price']);

        return Inertia::render('Inventory/EditComplementGroup', [
            'group' => $complementGroup->load('complements'),
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse|JsonResponse
    {
        $validated = $this->validateGroup($request);

        $group = DB::transaction(function () use ($validated, $request) {
            $group = ComplementGroup::create([
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'is_required' => $validated['is_required'],
                'min_choices' => $validated['is_required'] ? max(1, $validated['min_choices']) : $validated['min_choices'],
                'max_choices' => max($validated['min_choices'], $validated['max_choices']),
                'is_active' => $validated['is_active'] ?? true,
            ]);

            foreach ($validated['complements'] ?? [] as $index => $item) {
                $imagePath = null;
                if ($request->hasFile("complements.{$index}.image")) {
                    $imagePath = $request->file("complements.{$index}.image")->store('complements', 'public');
                }

                $group->complements()->create([
                    'store_id' => $group->store_id,
                    'product_id' => $item['product_id'] ?: null,
                    'name' => $item['name'],
                    'description' => $item['description'] ?? null,
                    'image_path' => $imagePath,
                    'price' => $item['price'] ?? 0,
                    'is_active' => $item['is_active'] ?? true,
                    'sort_order' => $index,
                ]);
            }

            return $group->load('complements');
        });

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json(['group' => $group], 201);
        }

        return redirect()->route('inventory.complements.index')->with('success', 'Grupo de complementos criado com sucesso!');
    }

    public function update(Request $request, ComplementGroup $complementGroup): RedirectResponse
    {
        $validated = $this->validateGroup($request);

        DB::transaction(function () use ($complementGroup, $validated, $request) {
            $complementGroup->update([
                'name' => $validated['name'],
                'description' => $validated['description'] ?? null,
                'is_required' => $validated['is_required'],
                'min_choices' => $validated['is_required'] ? max(1, $validated['min_choices']) : $validated['min_choices'],
                'max_choices' => max($validated['min_choices'], $validated['max_choices']),
                'is_active' => $validated['is_active'] ?? true,
            ]);

            $keptIds = [];
            foreach ($validated['complements'] ?? [] as $index => $item) {
                $uploadedImage = $request->file("complements.{$index}.image");

                if (! empty($item['id'])) {
                    $complement = Complement::where('complement_group_id', $complementGroup->id)
                        ->find($item['id']);
                    if ($complement) {
                        $imagePath = $complement->image_path;
                        if (! empty($item['remove_image']) && $imagePath) {
                            Storage::disk('public')->delete($imagePath);
                            $imagePath = null;
                        }
                        if ($uploadedImage) {
                            if ($imagePath) {
                                Storage::disk('public')->delete($imagePath);
                            }
                            $imagePath = $uploadedImage->store('complements', 'public');
                        }

                        $complement->update([
                            'product_id' => $item['product_id'] ?: null,
                            'name' => $item['name'],
                            'description' => $item['description'] ?? null,
                            'image_path' => $imagePath,
                            'price' => $item['price'] ?? 0,
                            'is_active' => $item['is_active'] ?? true,
                            'sort_order' => $index,
                        ]);
                        $keptIds[] = $complement->id;

                        continue;
                    }
                }

                $imagePath = $uploadedImage ? $uploadedImage->store('complements', 'public') : null;

                $created = $complementGroup->complements()->create([
                    'store_id' => $complementGroup->store_id,
                    'product_id' => $item['product_id'] ?: null,
                    'name' => $item['name'],
                    'description' => $item['description'] ?? null,
                    'image_path' => $imagePath,
                    'price' => $item['price'] ?? 0,
                    'is_active' => $item['is_active'] ?? true,
                    'sort_order' => $index,
                ]);
                $keptIds[] = $created->id;
            }

            $complementGroup->complements()->whereNotIn('id', $keptIds)->delete();
        });

        return redirect()->route('inventory.complements.index')->with('success', 'Grupo de complementos atualizado!');
    }

    public function destroy(ComplementGroup $complementGroup): RedirectResponse
    {
        $complementGroup->delete();

        return back()->with('success', 'Grupo de complementos removido.');
    }

    private function validateGroup(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:500'],
            'is_required' => ['required', 'boolean'],
            'min_choices' => ['required', 'integer', 'min:0', 'max:50'],
            'max_choices' => ['required', 'integer', 'min:1', 'max:50'],
            'is_active' => ['sometimes', 'boolean'],
            'complements' => ['nullable', 'array'],
            'complements.*.id' => ['nullable', 'integer'],
            'complements.*.product_id' => ['nullable', 'integer', 'exists:products,id'],
            'complements.*.name' => ['required', 'string', 'max:255'],
            'complements.*.description' => ['nullable', 'string', 'max:255'],
            'complements.*.image' => ['nullable', 'image', 'max:4096'],
            'complements.*.remove_image' => ['nullable', 'boolean'],
            'complements.*.price' => ['required', 'numeric', 'min:0'],
            'complements.*.is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
