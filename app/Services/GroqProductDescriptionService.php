<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class GroqProductDescriptionService
{
    public function improve(string $name, string $description, ?string $category = null): string
    {
        $apiKey = config('services.groq.api_key');
        $model = config('services.groq.model');

        if (! is_string($apiKey) || $apiKey === '' || ! is_string($model) || $model === '') {
            throw new RuntimeException('Groq is not configured.');
        }

        $response = Http::acceptJson()
            ->withToken($apiKey)
            ->timeout(25)
            ->post('https://api.groq.com/openai/v1/chat/completions', [
                'model' => $model,
                'temperature' => 0.55,
                'max_tokens' => 500,
                ...(str_starts_with($model, 'openai/gpt-oss-') ? ['reasoning_effort' => 'low'] : []),
                'messages' => [
                    [
                        'role' => 'system',
                        'content' => 'Você é redator de catálogo de produtos em português do Brasil. Sua tarefa é ENRIQUECER a descrição com um texto comercial claro, convidativo e útil — não apenas corrigir, formalizar ou repetir as mesmas palavras do nome e da descrição atual. Escreva normalmente 2 ou 3 frases complementares, buscando de 180 a 400 caracteres sem ultrapassar 500. Preserve os fatos informados e acrescente contexto prático sobre uso, aplicação ou ocasião de consumo quando isso fizer sentido para o produto e sua categoria. Se houver poucos dados, ainda crie uma apresentação mais completa usando sugestões genéricas de uso, sem inventar especificações. Não crie fatos sobre ingredientes, composição, material, marca, origem, medidas, sabor específico, qualidade, desempenho, compatibilidade, benefícios, certificações ou garantias que não tenham sido informados. Sugestões gerais de uso não devem ser apresentadas como características exclusivas do produto. Varie a construção das frases e evite paráfrase superficial. Não use emoji, negrito, título ou listas. Retorne somente a descrição, com no máximo 500 caracteres.',
                    ],
                    [
                        'role' => 'user',
                        'content' => json_encode([
                            'nome' => $name,
                            'categoria' => $category,
                            'descricao_atual' => $description,
                        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    ],
                ],
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Groq request failed.');
        }

        $suggestion = $response->json('choices.0.message.content');

        if (! is_string($suggestion) || trim($suggestion) === '') {
            throw new RuntimeException('Groq returned an empty suggestion.');
        }

        $suggestion = trim($suggestion);

        if (mb_strlen($suggestion) > 500) {
            throw new RuntimeException('Groq suggestion exceeded the description limit.');
        }

        return $suggestion;
    }
}
