<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\MenuImportJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MenuImportController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'url' => ['required', 'string', 'url:http,https', 'max:2048'],
            'include_complements' => ['sometimes', 'boolean'],
        ]);

        $job = MenuImportJob::create([
            'store_id' => $request->user()->store_id,
            'user_id' => $request->user()->id,
            'uuid' => (string) Str::uuid(),
            'source_url' => $validated['url'],
            'include_complements' => $request->boolean('include_complements', true),
            'status' => 'queued',
            'stage' => 'queued',
            'message' => 'Aguardando início na fila.',
        ]);

        return response()->json(['job' => $this->present($job)], 202);
    }

    public function show(Request $request, MenuImportJob $menuImportJob): JsonResponse
    {
        abort_unless((int) $menuImportJob->store_id === (int) $request->user()->store_id, 404);

        return response()->json(['job' => $this->present($menuImportJob)]);
    }

    private function present(MenuImportJob $job): array
    {
        return [
            'id' => $job->id,
            'status' => $job->status,
            'stage' => $job->stage,
            'message' => $job->message,
            'error' => $job->error,
            'summary' => $job->result_summary,
            'created_at' => $job->created_at?->toISOString(),
        ];
    }
}
