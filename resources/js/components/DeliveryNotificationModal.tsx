import { formatBRL } from '@/lib/format';
import { router, usePage } from '@inertiajs/react';
import {
    BellRing,
    CheckCircle2,
    CreditCard,
    MapPin,
    Phone,
    ShoppingBag,
    User,
    X,
    XCircle,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface OrderItem {
    id: number;
    product_name: string;
    complements?: Array<{ id?: number; name: string; price?: number }> | null;
    quantity: number;
    unit_price: number;
    total_price: number;
}

interface PendingOrder {
    id: number;
    code: string;
    status: string;
    payment_method: string;
    subtotal: number;
    discount: number;
    delivery_fee: number;
    total: number;
    delivery_address: string | null;
    delivery_neighborhood: string | null;
    notes: string | null;
    created_at: string;
    customer?: {
        id: number;
        name: string;
        phone: string | null;
    } | null;
    items: OrderItem[];
}

export default function DeliveryNotificationModal() {
    const { auth } = usePage<{
        auth?: {
            store?: { id?: number; delivery_notification_sound?: string | null } | null;
        };
    }>().props;
    const store = auth?.store;
    const [order, setOrder] = useState<PendingOrder | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const lastAlertedIdRef = useRef<number | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        const unlockAudio = () => {
            if (!audioRef.current) {
                audioRef.current = new Audio();
            }
            window.removeEventListener('click', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
        window.addEventListener('click', unlockAudio);
        window.addEventListener('keydown', unlockAudio);
        return () => {
            window.removeEventListener('click', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
    }, []);

    useEffect(() => {
        const saved = sessionStorage.getItem('last_alerted_delivery_order_id');
        if (saved) {
            lastAlertedIdRef.current = Number(saved);
        }
    }, []);

    useEffect(() => {
        if (!store?.id) return;

        let active = true;

        const checkPending = async () => {
            try {
                const res = await fetch('/delivery/pending-check', {
                    headers: { Accept: 'application/json' },
                    credentials: 'same-origin',
                });
                if (!res.ok) return;

                const data = await res.json();
                const pending: PendingOrder | null = data?.order ?? null;

                if (!active || !pending) return;

                if (lastAlertedIdRef.current !== pending.id) {
                    lastAlertedIdRef.current = pending.id;
                    sessionStorage.setItem('last_alerted_delivery_order_id', String(pending.id));
                    setOrder(pending);

                    const sound = store.delivery_notification_sound || '1';
                    const audio = audioRef.current ?? new Audio();
                    audio.src = `/${sound}.mp3`;
                    audio.currentTime = 0;
                    audio.play().catch(() => {});
                }
            } catch {
                // ignore network hiccups
            }
        };

        checkPending();
        const interval = setInterval(checkPending, 8000);

        return () => {
            active = false;
            clearInterval(interval);
        };
    }, [store?.id, store?.delivery_notification_sound]);

    if (!order) return null;

    const handleAction = (status: 'preparing' | 'cancelled') => {
        setSubmitting(true);
        router.patch(
            `/delivery/orders/${order.id}/status`,
            { status },
            {
                preserveScroll: true,
                onFinish: () => {
                    setSubmitting(false);
                    setOrder(null);
                },
            }
        );
    };

    const paymentLabels: Record<string, string> = {
        pix: 'PIX',
        dinheiro: 'Dinheiro',
        cartao_credito: 'Cartão de Crédito',
        cartao_debito: 'Cartão de Débito',
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200 animate-in fade-in zoom-in-95 duration-200">
                {/* Header */}
                <div className="flex items-center justify-between bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-4 text-white">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                            <BellRing className="h-5 w-5 animate-bounce" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="text-base font-bold">Novo Pedido Delivery</h3>
                                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
                                    {order.code}
                                </span>
                            </div>
                            <p className="text-xs text-emerald-100">
                                Aguardando aprovação da loja
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setOrder(null)}
                        className="rounded-xl p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                        aria-label="Fechar"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="max-h-[65vh] space-y-4 overflow-y-auto p-6">
                    {/* Customer & Delivery Info */}
                    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                        <div className="flex items-start gap-2.5">
                            <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            <div>
                                <p className="text-xs text-slate-500">Cliente</p>
                                <p className="font-semibold text-slate-900">
                                    {order.customer?.name || 'Cliente Delivery'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            <div>
                                <p className="text-xs text-slate-500">Telefone</p>
                                <p className="font-semibold text-slate-900">
                                    {order.customer?.phone || 'Não informado'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5 sm:col-span-2">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            <div>
                                <p className="text-xs text-slate-500">Endereço / Entrega</p>
                                <p className="font-medium text-slate-900">
                                    {order.delivery_address || 'Retirada no balcão'}
                                    {order.delivery_neighborhood ? ` (${order.delivery_neighborhood})` : ''}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5 sm:col-span-2">
                            <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            <div>
                                <p className="text-xs text-slate-500">Pagamento</p>
                                <p className="font-medium text-slate-900">
                                    {paymentLabels[order.payment_method] || order.payment_method}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Items */}
                    <div>
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                            <ShoppingBag className="h-3.5 w-3.5" />
                            Itens do Pedido
                        </div>
                        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4">
                            {order.items.map((item) => (
                                <div key={item.id} className="py-2.5 text-sm">
                                    <div className="flex justify-between font-medium text-slate-900">
                                        <span>
                                            {item.quantity}x {item.product_name}
                                        </span>
                                        <span className="font-semibold">{formatBRL(item.total_price)}</span>
                                    </div>
                                    {item.complements && item.complements.length > 0 && (
                                        <div className="mt-1 space-y-0.5 pl-4 text-xs text-slate-500">
                                            {item.complements.map((c, idx) => (
                                                <div key={c.id ?? idx}>
                                                    + {c.name}
                                                    {Number(c.price ?? 0) > 0
                                                        ? ` (${formatBRL(Number(c.price))})`
                                                        : ''}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {order.notes && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                            <span className="font-semibold">Obs:</span> {order.notes}
                        </div>
                    )}

                    {/* Totals */}
                    <div className="space-y-1.5 rounded-2xl bg-slate-900 p-4 text-sm text-white">
                        <div className="flex justify-between text-slate-300">
                            <span>Subtotal</span>
                            <span>{formatBRL(order.subtotal)}</span>
                        </div>
                        <div className="flex justify-between text-slate-300">
                            <span>Taxa de entrega</span>
                            <span>{formatBRL(order.delivery_fee)}</span>
                        </div>
                        <div className="flex justify-between border-t border-slate-700 pt-2 text-base font-bold text-white">
                            <span>Total</span>
                            <span className="text-emerald-400">{formatBRL(order.total)}</span>
                        </div>
                    </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('cancelled')}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                    >
                        <XCircle className="h-4 w-4" />
                        Recusar
                    </button>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction('preparing')}
                        className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                        <CheckCircle2 className="h-4 w-4" />
                        Aprovar Pedido
                    </button>
                </div>
            </div>
        </div>
    );
}
