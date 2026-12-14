import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, LoaderCircle, X } from 'lucide-react';

interface PointPaymentModalProps {
    open: boolean;
    transactionId: number | null;
    orderCode: string | null;
    amount: number;
    onClose: () => void;
    onPaid: () => void;
    onCancelled: () => void;
}

const formatBRL = (amount: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount || 0);

export default function PointPaymentModal({
    open,
    transactionId,
    orderCode,
    amount,
    onClose,
    onPaid,
    onCancelled,
}: PointPaymentModalProps) {
    const [canceling, setCanceling] = useState(false);
    const [paid, setPaid] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const checkingRef = useRef(false);

    useEffect(() => {
        if (!open || !transactionId || paid) return;

        let active = true;
        const checkStatus = async () => {
            if (checkingRef.current) return;
            checkingRef.current = true;
            try {
                const response = await fetch(`/mercadopago/point/${transactionId}/status`, {
                    headers: { Accept: 'application/json' },
                });
                if (!response.ok) return;
                const result = await response.json();
                if (!active) return;

                if (result.status === 'PAID') {
                    setPaid(true);
                    window.setTimeout(onPaid, 700);
                } else if (['CANCELLED', 'EXPIRED', 'FAILED', 'REFUNDED'].includes(result.status)) {
                    onCancelled();
                }
            } catch {
                // Mantém a espera enquanto a conexão com a maquininha é restabelecida.
            } finally {
                checkingRef.current = false;
            }
        };

        void checkStatus();
        const timer = window.setInterval(() => void checkStatus(), 3000);

        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [open, transactionId, paid, onPaid, onCancelled]);

    if (!open) return null;

    const cancelPayment = async () => {
        if (!transactionId || canceling) return;
        setCanceling(true);
        setError(null);
        try {
            const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
            const response = await fetch(`/mercadopago/point/${transactionId}/cancel`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': token || '' },
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Não foi possível cancelar agora.');
            if (result.status !== 'CANCELLED') {
                throw new Error('A cobrança já está na maquininha. Aguarde a conclusão antes de usar outra forma de pagamento.');
            }
            onCancelled();
        } catch (cancelError) {
            setError(cancelError instanceof Error ? cancelError.message : 'Não foi possível cancelar agora.');
        } finally {
            setCanceling(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <section role="dialog" aria-modal="true" aria-labelledby="point-payment-title" className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
                <header className="flex items-center justify-between bg-gradient-to-r from-sky-700 to-blue-700 px-5 py-4 text-white">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5">
                            <img src="/images/icons_banks/mercadopafo.png" alt="" className="h-full w-full object-contain" />
                        </span>
                        <div>
                            <p className="text-xs font-semibold text-sky-100">Mercado Pago</p>
                            <h2 id="point-payment-title" className="text-lg font-extrabold">Pagamento na maquininha</h2>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Minimizar pagamento" className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white">
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="space-y-5 p-6 text-center">
                    {paid ? (
                        <div className="flex flex-col items-center gap-2 py-4 text-emerald-700">
                            <CheckCircle2 className="h-14 w-14" />
                            <p className="text-lg font-extrabold">Pagamento aprovado</p>
                        </div>
                    ) : (
                        <>
                            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sky-50 text-sky-700">
                                <LoaderCircle className="h-8 w-8 animate-spin" />
                            </div>
                            <div>
                                <p className="text-3xl font-black tabular-nums text-slate-900">{formatBRL(amount)}</p>
                                {orderCode && <p className="mt-1 text-xs font-semibold text-slate-500">Pedido {orderCode}</p>}
                                <p className="mt-4 text-sm font-bold text-slate-800">Conclua o pagamento na maquininha.</p>
                                <p className="mt-1 text-xs text-slate-500">A tela será atualizada assim que o pagamento for confirmado.</p>
                            </div>
                        </>
                    )}

                    {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p>}

                    {!paid && (
                        <div className="flex gap-2">
                            <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">Minimizar</button>
                            <button type="button" onClick={cancelPayment} disabled={canceling} className="flex-1 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60">
                                {canceling ? 'Cancelando...' : 'Cancelar cobrança'}
                            </button>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}
