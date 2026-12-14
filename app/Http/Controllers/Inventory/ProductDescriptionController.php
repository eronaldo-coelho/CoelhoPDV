<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Services\GroqProductDescriptionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Throwable;

class ProductDescriptionController extends Controller
{
    public function __invoke(Request $request, GroqProductDescriptionService $rewriter): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'category' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        if (! config('services.groq.api_key')) {
            return response()->json([
                'message' => 'Configure a chave da API Groq no arquivo .env para usar esta função.',
            ], 503);
        }

        try {
            $suggestion = $rewriter->improve(
                $validated['name'],
                $validated['description'] ?? '',
                $validated['category'] ?? null,
            );
        } catch (RuntimeException $exception) {
            if ($exception->getMessage() === 'Groq suggestion exceeded the description limit.') {
                return response()->json([
                    'message' => 'A sugestão ultrapassou o limite de 500 caracteres. Tente novamente.',
                ], 502);
            }

            return response()->json([
                'message' => 'Não foi possível gerar a descrição agora. Confira a configuração da API Groq e tente novamente.',
            ], 502);
        } catch (Throwable) {
            return response()->json([
                'message' => 'Não foi possível gerar a descrição agora. Tente novamente em instantes.',
            ], 502);
        }

        return response()->json(['suggestion' => $suggestion]);
    }
}
