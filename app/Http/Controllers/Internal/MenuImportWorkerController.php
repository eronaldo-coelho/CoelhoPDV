<?php

namespace App\Http\Controllers\Internal;

use App\Http\Controllers\Controller;
use App\Models\MenuImportJob;
use App\Services\MenuImportCatalogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class MenuImportWorkerController extends Controller
{
    public function claim(): JsonResponse
    {
        $job = DB::transaction(function (): ?MenuImportJob {
            $expiredJobs = MenuImportJob::query()
                ->where('status', 'processing')
                ->where('claimed_at', '<', now()->subMinutes(90))
                ->lockForUpdate()
                ->get();

            foreach ($expiredJobs as $expiredJob) {
                Storage::disk('public')->deleteDirectory('menu-import-staging/'.$expiredJob->uuid);
                $expiredJob->assets()->delete();
                $expiredJob->update([
                    'status' => 'failed',
                    'message' => 'O worker foi interrompido antes de concluir a importação.',
                    'error' => 'Tempo limite de processamento excedido. Envie o cardápio novamente.',
                    'completed_at' => now(),
                ]);
            }

            $job = MenuImportJob::query()
                ->where('status', 'queued')
                ->orderBy('id')
                ->lockForUpdate()
                ->first();

            if (! $job) {
                return null;
            }

            $job->update([
                'status' => 'processing',
                'stage' => 'fetching',
                'message' => 'Worker iniciado; preparando a leitura do cardápio.',
                'claimed_at' => now(),
            ]);

            return $job->fresh();
        });

        if (! $job) {
            return response()->json(['job' => null]);
        }

        return response()->json(['job' => [
            'id' => $job->id,
            'uuid' => $job->uuid,
            'url' => $job->source_url,
            'include_complements' => $job->include_complements,
        ]]);
    }

    public function progress(Request $request, MenuImportJob $menuImportJob): JsonResponse
    {
        $validated = $request->validate([
            'stage' => ['required', 'in:fetching,extracting,images,saving'],
            'message' => ['nullable', 'string', 'max:255'],
            'status' => ['sometimes', 'in:processing,failed'],
            'error' => ['nullable', 'string', 'max:2000'],
        ]);

        abort_unless($menuImportJob->status === 'processing', 409);

        $menuImportJob->update([
            'stage' => $validated['stage'],
            'message' => $validated['message'] ?? null,
            'status' => $validated['status'] ?? 'processing',
            'error' => $validated['error'] ?? null,
            'claimed_at' => now(),
            'completed_at' => ($validated['status'] ?? null) === 'failed' ? now() : null,
        ]);

        if (($validated['status'] ?? null) === 'failed') {
            Storage::disk('public')->deleteDirectory('menu-import-staging/'.$menuImportJob->uuid);
            $menuImportJob->assets()->delete();
        }

        return response()->json(['ok' => true]);
    }

    public function storeAsset(Request $request, MenuImportJob $menuImportJob): JsonResponse
    {
        abort_unless($menuImportJob->status === 'processing', 409);

        $validated = $request->validate([
            'image' => ['required', 'image', 'mimes:webp', 'max:4096'],
            'owners' => ['required', 'string', 'max:50000'],
        ]);
        $owners = json_decode($validated['owners'], true);
        $ownersValidator = Validator::make(['owners' => $owners], [
            'owners' => ['required', 'array', 'min:1', 'max:250'],
            'owners.*.type' => ['required', 'in:product,option'],
            'owners.*.ref' => ['required', 'string', 'max:100'],
            'owners.*.sort_order' => ['required', 'integer', 'min:0', 'max:65535'],
        ]);
        $ownersValidator->validate();

        $path = $request->file('image')->storeAs(
            'menu-import-staging/'.$menuImportJob->uuid,
            Str::uuid().'.webp',
            'public',
        );

        try {
            DB::transaction(function () use ($menuImportJob, $owners, $path): void {
                foreach ($owners as $owner) {
                    $menuImportJob->assets()->create([
                        'owner_type' => $owner['type'],
                        'owner_ref' => $owner['ref'],
                        'sort_order' => $owner['sort_order'],
                        'path' => $path,
                    ]);
                }
            });
            $menuImportJob->update(['claimed_at' => now()]);
        } catch (Throwable $exception) {
            Storage::disk('public')->delete($path);
            throw $exception;
        }

        return response()->json(['ok' => true]);
    }

    public function complete(Request $request, MenuImportJob $menuImportJob, MenuImportCatalogService $catalog): JsonResponse
    {
        abort_unless($menuImportJob->status === 'processing', 409);

        $validated = $request->validate([
            'catalog' => ['required', 'array'],
            'catalog.categories' => ['present', 'array', 'max:100'],
            'catalog.categories.*.ref' => ['required', 'string', 'max:100'],
            'catalog.categories.*.name' => ['required', 'string', 'max:255'],
            'catalog.products' => ['required', 'array', 'min:1', 'max:500'],
            'catalog.products.*.ref' => ['required', 'string', 'max:100'],
            'catalog.products.*.category_ref' => ['nullable', 'string', 'max:100'],
            'catalog.products.*.name' => ['required', 'string', 'max:255'],
            'catalog.products.*.description' => ['nullable', 'string', 'max:2000'],
            'catalog.products.*.price' => ['required', 'numeric', 'min:0', 'max:99999999'],
            'catalog.products.*.promotional_price' => ['nullable', 'numeric', 'min:0', 'max:99999999'],
            'catalog.products.*.groups' => ['present', 'array', 'max:50'],
            'catalog.products.*.groups.*.ref' => ['required', 'string', 'max:100'],
            'catalog.products.*.groups.*.name' => ['required', 'string', 'max:255'],
            'catalog.products.*.groups.*.min' => ['required', 'integer', 'min:0', 'max:50'],
            'catalog.products.*.groups.*.max' => ['required', 'integer', 'min:1', 'max:50'],
            'catalog.products.*.groups.*.options' => ['present', 'array', 'max:100'],
            'catalog.products.*.groups.*.options.*.ref' => ['required', 'string', 'max:100'],
            'catalog.products.*.groups.*.options.*.name' => ['required', 'string', 'max:255'],
            'catalog.products.*.groups.*.options.*.price' => ['required', 'numeric', 'min:0', 'max:99999999'],
        ]);

        $summary = $catalog->import($menuImportJob, $validated['catalog']);
        $menuImportJob->update([
            'status' => 'completed',
            'stage' => 'completed',
            'message' => 'Cardápio importado e salvo com sucesso.',
            'result_summary' => $summary,
            'error' => null,
            'completed_at' => now(),
        ]);

        Storage::disk('public')->deleteDirectory('menu-import-staging/'.$menuImportJob->uuid);
        $menuImportJob->assets()->delete();

        return response()->json(['summary' => $summary], Response::HTTP_OK);
    }
}
