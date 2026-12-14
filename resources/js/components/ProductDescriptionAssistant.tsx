import React, { useState } from 'react';
import { LoaderCircle, Sparkles } from 'lucide-react';

interface ProductDescriptionAssistantProps {
    name: string;
    description: string;
    category?: string;
    onApply: (suggestion: string) => void;
}

export default function ProductDescriptionAssistant({
    name,
    description,
    category = '',
    onApply,
}: ProductDescriptionAssistantProps) {
    const [loading, setLoading] = useState(false);
    const [suggestion, setSuggestion] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const generateSuggestion = async () => {
        setLoading(true);
        setError(null);
        setSuggestion(null);

        try {
            const csrfToken = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
            const endpoint = new URL('/estoque/products/improve-description', window.location.origin);
            const requestOptions: RequestInit = {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    ...(csrfToken ? { 'X-CSRF-TOKEN': csrfToken } : {}),
                },
                body: JSON.stringify({
                    name,
                    description,
                    ...(category.trim() ? { category: category.trim() } : {}),
                }),
            };
            let response = await fetch(endpoint, requestOptions);

            const finalUrl = new URL(response.url);
            const endpointPath = endpoint.pathname.replace(/\/+$/, '');
            const finalPath = finalUrl.pathname.replace(/\/+$/, '');
            const redirectedPostAsGet =
                response.redirected &&
                response.status === 405 &&
                response.headers.get('Allow')?.split(',').some((method) => method.trim() === 'POST');

            if (redirectedPostAsGet && finalUrl.origin === endpoint.origin && finalPath === endpointPath) {
                response = await fetch(finalUrl, requestOptions);
            }

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(result.message || 'Não foi possível enriquecer a descrição agora.');
            }

            if (typeof result.suggestion !== 'string' || !result.suggestion.trim()) {
                throw new Error('A IA não retornou uma sugestão válida. Tente novamente.');
            }

            setSuggestion(result.suggestion.trim());
        } catch (requestError) {
            setError(requestError instanceof Error ? requestError.message : 'Erro inesperado ao consultar a IA.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <button
                type="button"
                onClick={generateSuggestion}
                disabled={loading || !name.trim()}
                title={!name.trim() ? 'Informe o nome do produto primeiro' : 'Enriquecer descrição com IA'}
                className="mt-2 float-right inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-white/95 px-2 py-1 text-[11px] font-semibold text-violet-700 shadow-sm transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {loading ? <LoaderCircle className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                {loading ? 'Criando sugestão...' : 'Enriquecer com IA'}
            </button>

            {suggestion && (
                <div className="mt-2 rounded-xl border border-violet-200 bg-violet-50/70 p-3">
                    <p className="mb-1 text-xs font-semibold text-violet-800">Sugestão (revise antes de aplicar)</p>
                    <p className="whitespace-pre-wrap text-sm text-slate-700">{suggestion}</p>
                    <div className="mt-3 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setSuggestion(null)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white"
                        >
                            Descartar
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                onApply(suggestion);
                                setSuggestion(null);
                            }}
                            className="rounded-lg bg-violet-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-800"
                        >
                            Usar sugestão
                        </button>
                    </div>
                </div>
            )}

            {error && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{error}</p>}
        </>
    );
}
