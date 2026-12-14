import React, { useEffect, useId, useRef, useState } from 'react';

export interface MercadoPagoCardFormData {
    token: string;
    payment_method_id: string;
    issuer_id?: string | number;
    installments: number;
    payer: {
        email: string;
        identification: {
            type: string;
            number: string;
        };
    };
}

interface MercadoPagoBrickController {
    unmount: () => void;
}

interface MercadoPagoBricksBuilder {
    create: (
        name: 'cardPayment',
        containerId: string,
        settings: Record<string, unknown>,
    ) => Promise<MercadoPagoBrickController>;
}

interface MercadoPagoClient {
    bricks: () => MercadoPagoBricksBuilder;
}

declare global {
    interface Window {
        MercadoPago?: new (publicKey: string, options: { locale: string }) => MercadoPagoClient;
    }
}

interface Props {
    publicKey: string;
    amount: number;
    paymentMethod: 'debito' | 'credito';
    installments: number;
    onSubmit: (data: MercadoPagoCardFormData) => Promise<void>;
    onError: (message: string) => void;
}

function loadMercadoPagoSdk(): Promise<void> {
    if (window.MercadoPago) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const existingScript = document.querySelector<HTMLScriptElement>('script[data-mercadopago-sdk]');
        if (existingScript) {
            existingScript.addEventListener('load', () => resolve(), { once: true });
            existingScript.addEventListener('error', () => reject(new Error('Não foi possível carregar o Mercado Pago.')), { once: true });
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://sdk.mercadopago.com/js/v2';
        script.async = true;
        script.dataset.mercadopagoSdk = 'true';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Não foi possível carregar o Mercado Pago.'));
        document.head.appendChild(script);
    });
}

export default function MercadoPagoCardPayment({
    publicKey,
    amount,
    paymentMethod,
    installments,
    onSubmit,
    onError,
}: Props) {
    const reactId = useId();
    const containerId = `mp-card-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const [loading, setLoading] = useState(true);
    const submitRef = useRef(onSubmit);
    const errorRef = useRef(onError);

    submitRef.current = onSubmit;
    errorRef.current = onError;

    useEffect(() => {
        let cancelled = false;
        let controller: MercadoPagoBrickController | null = null;
        setLoading(true);

        loadMercadoPagoSdk()
            .then(async () => {
                if (cancelled || !window.MercadoPago) return;

                const excludedTypes = paymentMethod === 'debito'
                    ? ['credit_card', 'prepaid_card']
                    : ['debit_card', 'prepaid_card'];
                const client = new window.MercadoPago(publicKey, { locale: 'pt-BR' });
                const builder = client.bricks();
                const brick = await builder.create('cardPayment', containerId, {
                    initialization: { amount },
                    customization: {
                        paymentMethods: {
                            minInstallments: installments,
                            maxInstallments: installments,
                            types: { excluded: excludedTypes },
                        },
                    },
                    callbacks: {
                        onReady: () => {
                            if (!cancelled) setLoading(false);
                        },
                        onSubmit: async (formData: MercadoPagoCardFormData) => submitRef.current(formData),
                        onError: (error: unknown) => {
                            const message = error instanceof Error ? error.message : 'Confira os dados do cartão e tente novamente.';
                            errorRef.current(message);
                        },
                    },
                });

                if (cancelled) {
                    brick.unmount();
                } else {
                    controller = brick;
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setLoading(false);
                    errorRef.current(error instanceof Error ? error.message : 'Não foi possível abrir o formulário do Mercado Pago.');
                }
            });

        return () => {
            cancelled = true;
            controller?.unmount();
        };
    }, [amount, containerId, installments, paymentMethod, publicKey]);

    return (
        <div className="space-y-2">
            {loading && <p className="text-center text-xs text-slate-500">Carregando pagamento seguro...</p>}
            <div id={containerId} />
        </div>
    );
}
