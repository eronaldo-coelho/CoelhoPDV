<?php

namespace Tests\Feature;

use App\Models\Store;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ProductDescriptionAssistantTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_receives_a_groq_suggestion_using_only_product_name_and_description(): void
    {
        $this->actingAs($this->createStoreUser());
        config([
            'services.groq.api_key' => 'test-groq-key',
            'services.groq.model' => 'llama-3.1-8b-instant',
        ]);

        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => 'Refrigerante de cola em lata de 350 ml.']],
                ],
            ]),
        ]);

        $this->postJson('/estoque/products/improve-description', [
            'name' => 'Refrigerante Cola 350ml',
            'description' => 'Lata de 350 ml.',
        ])
            ->assertOk()
            ->assertJson(['suggestion' => 'Refrigerante de cola em lata de 350 ml.']);

        Http::assertSent(function (ClientRequest $request): bool {
            $data = $request->data();

            return $request->url() === 'https://api.groq.com/openai/v1/chat/completions'
                && $data['model'] === 'llama-3.1-8b-instant'
                && count($data['messages']) === 2
                && str_contains($data['messages'][0]['content'], 'ENRIQUECER')
                && str_contains($data['messages'][0]['content'], '2 ou 3 frases complementares')
                && str_contains($data['messages'][0]['content'], 'sem inventar especificações')
                && $data['messages'][1]['content'] === json_encode([
                    'nome' => 'Refrigerante Cola 350ml',
                    'categoria' => null,
                    'descricao_atual' => 'Lata de 350 ml.',
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        });
    }

    public function test_description_suggestion_requires_authentication_and_valid_product_name(): void
    {
        $this->postJson('/estoque/products/improve-description', [
            'name' => 'Produto teste',
            'description' => '',
        ])->assertUnauthorized();

        $this->getJson('/estoque/products/improve-description?name=Produto%20teste')
            ->assertUnauthorized();

        $this->actingAs($this->createStoreUser());

        $this->postJson('/estoque/products/improve-description', [
            'name' => '',
            'description' => str_repeat('a', 501),
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'description']);
    }

    public function test_description_suggestion_returns_a_clear_error_when_groq_is_not_configured(): void
    {
        $this->actingAs($this->createStoreUser());
        config(['services.groq.api_key' => null]);

        $this->postJson('/estoque/products/improve-description', [
            'name' => 'Produto teste',
            'description' => '',
        ])->assertStatus(503)
            ->assertJsonPath('message', 'Configure a chave da API Groq no arquivo .env para usar esta função.');
    }

    public function test_groq_errors_do_not_expose_provider_details(): void
    {
        $this->actingAs($this->createStoreUser());
        config([
            'services.groq.api_key' => 'test-groq-key',
            'services.groq.model' => 'llama-3.1-8b-instant',
        ]);
        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response(['error' => 'private provider detail'], 500),
        ]);

        $this->postJson('/estoque/products/improve-description', [
            'name' => 'Produto teste',
            'description' => '',
        ])->assertStatus(502)
            ->assertJsonMissing(['error' => 'private provider detail']);
    }

    public function test_gpt_oss_uses_low_reasoning_effort_and_a_larger_completion_budget(): void
    {
        $this->actingAs($this->createStoreUser());
        config([
            'services.groq.api_key' => 'test-groq-key',
            'services.groq.model' => 'openai/gpt-oss-20b',
        ]);
        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => 'Café torrado e moído em embalagem de 500 g.']],
                ],
            ]),
        ]);

        $this->postJson('/estoque/products/improve-description', [
            'name' => 'Café em grãos',
            'description' => 'Café torrado e moído, embalagem de 500 g.',
        ])->assertOk();

        Http::assertSent(fn (ClientRequest $request): bool => $request->data()['max_tokens'] === 500
            && $request->data()['reasoning_effort'] === 'low'
        );
    }

    private function createStoreUser(): User
    {
        $suffix = random_int(100000, 999999);
        $store = Store::create([
            'document_number' => '98'.$suffix,
            'legal_name' => 'Loja de teste '.$suffix,
            'is_active' => true,
        ]);

        return User::factory()->create([
            'store_id' => $store->id,
            'is_active' => true,
        ]);
    }

    public function test_get_method_can_generate_a_description_suggestion(): void
    {
        $this->actingAs($this->createStoreUser());
        config([
            'services.groq.api_key' => 'test-groq-key',
            'services.groq.model' => 'llama-3.1-8b-instant',
        ]);
        Http::fake([
            'https://api.groq.com/openai/v1/chat/completions' => Http::response([
                'choices' => [
                    ['message' => ['content' => 'Descrição gerada para o produto.']],
                ],
            ]),
        ]);

        $this->getJson('/estoque/products/improve-description?'.http_build_query([
            'name' => 'Produto teste',
            'description' => 'Descrição original.',
        ]))
            ->assertOk()
            ->assertJson(['suggestion' => 'Descrição gerada para o produto.']);
    }
}
