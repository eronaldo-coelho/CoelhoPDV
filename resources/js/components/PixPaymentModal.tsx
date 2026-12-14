import React, { useEffect, useState } from 'react';
import { BadgeCheck, Check, Clock3, Copy, LockKeyhole, QrCode, ScanLine, X } from 'lucide-react';

interface PixPaymentModalProps {
    open: boolean;
    transactionId: number | null;
    orderId: number | null;
    orderCode: string | null;
    amount: number;
    qrCodeBase64: string | null;
    copyPaste: string | null;
    onClose: () => void;
    onPaid: (orderId: number | null) => void;
}

export default function PixPaymentModal({
    open,
    transactionId,
    orderId,
    orderCode,
    amount,
    qrCodeBase64,
    copyPaste,
    onClose,
    onPaid,
}: PixPaymentModalProps) {
    const [copied, setCopied] = useState(false);
    const [copyError, setCopyError] = useState(false);
    const [paid, setPaid] = useState(false);

    useEffect(() => {
        if (open) {
            setPaid(false);
            setCopied(false);
            setCopyError(false);
        }
    }, [open, transactionId]);

    useEffect(() => {
        if (!open || !transactionId || paid) {
            return;
        }

        const interval = setInterval(async () => {
            try {
                const response = await fetch(`/asaas/pix/${transactionId}/status`, {
                    headers: { Accept: 'application/json' },
                });
                if (!response.ok) return;

                const data = await response.json();
                if (data.status === 'PAID') {
                    setPaid(true);
                    clearInterval(interval);

                    // Confirmação sonora leve via Web Audio API
                    try {
                        const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
                        const osc = ctx.createOscillator();
                        const gain = ctx.createGain();
                        osc.connect(gain);
                        gain.connect(ctx.destination);
                        osc.frequency.value = 880;
                        gain.gain.setValueAtTime(0.15, ctx.currentTime);
                        osc.start();
                        osc.stop(ctx.currentTime + 0.18);
                    } catch {
                        // Ignora se áudio estiver bloqueado pelo navegador
                    }

                    setTimeout(() => {
                        onPaid(orderId);
                    }, 900);
                }
            } catch {
                // Ignora falhas temporárias de rede durante o polling
            }
        }, 2500);

        return () => clearInterval(interval);
    }, [open, transactionId, paid, orderId, onPaid]);

    if (!open) return null;

    const handleCopy = async () => {
        if (!copyPaste) return;
        try {
            await navigator.clipboard.writeText(copyPaste);
            setCopied(true);
            setCopyError(false);
            setTimeout(() => setCopied(false), 2200);
        } catch {
            setCopyError(true);
        }
    };

    const formattedAmount = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(amount || 0);

    return (
        <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6">
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="pix-payment-title"
                className="my-auto w-full max-w-lg overflow-hidden rounded-[1.75rem] border border-white/70 bg-[#fffdfa] shadow-[0_32px_100px_-24px_rgba(15,23,42,0.65)]"
            >
                <div className="relative overflow-hidden bg-gradient-to-br from-[#174d42] via-[#126b59] to-[#0f766e] px-5 pb-6 pt-5 text-white sm:px-7 sm:pt-6">
                    <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full border border-white/10" />
                    <div className="absolute -right-1 top-8 h-32 w-32 rounded-full border border-white/10" />
                    <div className="relative flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                                <QrCode className="h-5 w-5" />
                            </span>
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-100">
                                    <span className="h-2 w-2 rounded-full bg-emerald-300" />
                                    Pagamento seguro
                                </div>
                                <h2 id="pix-payment-title" className="mt-1 text-lg font-extrabold tracking-tight sm:text-xl">
                                    Pague com Pix
                                </h2>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Fechar pagamento Pix"
                            className="rounded-xl p-2 text-white/75 transition hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    <div className="relative mt-5 flex items-end justify-between gap-3">
                        <div>
                            {orderCode && (
                                <p className="mb-1 text-xs font-medium text-emerald-100/80">
                                    Pedido <span className="font-bold text-white">#{orderCode}</span>
                                </p>
                            )}
                            <p className="text-3xl font-black tracking-tight tabular-nums sm:text-4xl">
                                {formattedAmount}
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/90">
                            <LockKeyhole className="h-3.5 w-3.5" />
                            PIX
                        </span>
                    </div>
                </div>

                {paid ? (
                    <div className="px-6 py-10 text-center sm:px-10 sm:py-12">
                        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-emerald-50">
                            <BadgeCheck className="h-10 w-10" />
                        </div>
                        <h3 className="mt-6 text-2xl font-extrabold tracking-tight text-slate-900">
                            Pix confirmado!
                        </h3>
                        <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-500">
                            Recebemos o pagamento. Estamos finalizando seu pedido e preparando o comprovante.
                        </p>
                        <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
                            <Check className="h-4 w-4" /> Tudo certo por aqui
                        </div>
                    </div>
                ) : (
                    <div className="px-5 pb-5 pt-5 sm:px-7 sm:pb-7">
                        <p className="text-center text-sm text-slate-600">
                            Escaneie o código com o app do seu banco
                        </p>

                        <div className="mx-auto mt-4 flex w-fit rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-[0_12px_36px_-20px_rgba(15,23,42,0.3)] sm:p-4">
                            {qrCodeBase64 ? (
                                <img
                                    src={`data:image/png;base64,${qrCodeBase64}`}
                                    alt="QR Code Pix para pagamento"
                                    className="h-48 w-48 object-contain sm:h-56 sm:w-56"
                                />
                            ) : (
                                <div className="flex h-48 w-48 flex-col items-center justify-center gap-3 rounded-2xl bg-slate-50 text-slate-400 sm:h-56 sm:w-56">
                                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm">
                                        <QrCode className="h-6 w-6" />
                                    </span>
                                    <span className="text-xs font-semibold">Preparando seu QR Code...</span>
                                </div>
                            )}
                        </div>

                        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Pix Copia e Cola</p>
                                    <p className="mt-0.5 text-[11px] text-slate-500">Também pode copiar o código</p>
                                </div>
                                <ScanLine className="h-5 w-5 text-emerald-700" />
                            </div>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    readOnly
                                    value={copyPaste || ''}
                                    aria-label="Código Pix copia e cola"
                                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 font-mono text-xs text-slate-600 outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={handleCopy}
                                    disabled={!copyPaste}
                                    className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-extrabold text-white transition disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 ${
                                        copied ? 'bg-emerald-700' : 'bg-[#126b59] hover:bg-[#0f594b]'
                                    }`}
                                >
                                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                    <span>{copied ? 'Copiado' : 'Copiar'}</span>
                                </button>
                            </div>
                            {copyError && (
                                <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
                                    Não foi possível copiar. Selecione e copie o código manualmente.
                                </p>
                            )}
                        </div>

                        <div className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800">
                            <Clock3 className="h-4 w-4 shrink-0" />
                            A confirmação acontece automaticamente após o pagamento.
                        </div>
                    </div>
                )}
            </section>
        </div>
    );
}
