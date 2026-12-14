import { createExtractionMessages } from './prompt.js';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MIN_REQUEST_GAP_MS = 1_100;
let lastRequestAt = 0;

async function waitForRateLimit() {
    const wait = MIN_REQUEST_GAP_MS - (Date.now() - lastRequestAt);
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastRequestAt = Date.now();
}

export async function extractChunk({ html, baseUrl, includeComplements }) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('O worker não está configurado com GROQ_API_KEY.');

    await waitForRateLimit();
    const response = await fetch(GROQ_URL, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(60_000),
        body: JSON.stringify({
            model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
            temperature: 0,
            max_tokens: 5000,
            messages: createExtractionMessages({ baseUrl, html, includeComplements }),
        }),
    });

    if (!response.ok) {
        const detail = (await response.text()).slice(0, 500);
        throw new Error(`Groq respondeu HTTP ${response.status}: ${detail}`);
    }

    const result = await response.json();
    const choice = result.choices?.[0];
    if (choice?.finish_reason === 'length') {
        const error = new Error('A resposta do modelo atingiu o limite de saída e precisa ser dividida em partes menores.');
        error.code = 'GROQ_OUTPUT_TRUNCATED';
        throw error;
    }
    const content = choice?.message?.content;
    if (typeof content !== 'string' || content.trim() === '') {
        throw new Error('Groq não retornou registros de catálogo.');
    }
    return content;
}