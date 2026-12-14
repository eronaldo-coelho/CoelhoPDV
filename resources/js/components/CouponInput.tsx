import React, { useState } from 'react';
import { Ticket, Check, X, Loader2 } from 'lucide-react';

export interface AppliedCouponInfo {
    code: string;
    discount: number;
    formatted_discount: string;
}

export interface AvailableCouponOption {
    id: number;
    code: string;
    name?: string | null;
    discount_type: 'percentage' | 'fixed';
    discount_value: number;
    formatted_discount: string;
    min_order_value?: number | null;
    first_order_only?: boolean;
    max_uses_per_customer?: number | null;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function CouponInput({
    subtotal,
    channel,
    customerId,
    appliedCoupon,
    availableCoupons = [],
    onApply,
}: {
    subtotal: number;
    channel: 'pdv' | 'delivery';
    customerId?: number | null;
    appliedCoupon: AppliedCouponInfo | null;
    availableCoupons?: AvailableCouponOption[];
    onApply: (coupon: AppliedCouponInfo | null) => void;
}) {
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleValidate = async (targetCode?: string) => {
        const trimmed = (targetCode ?? code).trim().toUpperCase();
        if (!trimmed || subtotal <= 0 || loading) return;

        setLoading(true);
        setError(null);

        try {
            const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
            const csrf = match ? decodeURIComponent(match[1]) : '';
            const res = await fetch('/cupons/validar', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    code: trimmed,
                    subtotal,
                    channel,
                    customer_id: customerId || null,
                }),
            });

            const data = await res.json();
            if (!res.ok || !data.valid) {
                setError(data.message || 'Cupom inválido.');
                onApply(null);
                return;
            }

            onApply({
                code: data.coupon.code,
                discount: Number(data.discount),
                formatted_discount: data.coupon.formatted_discount,
            });
            setCode('');
        } catch {
            setError('Erro ao validar cupom.');
        } finally {
            setLoading(false);
        }
    };

    if (appliedCoupon) {
        return (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div className="truncate">
                        <span className="font-mono font-extrabold text-emerald-900">
                            {appliedCoupon.code}
                        </span>
                        <span className="ml-1.5 font-semibold text-emerald-700">
                            (-{formatBRL(appliedCoupon.discount)})
                        </span>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        onApply(null);
                        setError(null);
                    }}
                    className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                    title="Remover cupom"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {availableCoupons.length > 0 && (
                <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                        Cupons disponíveis (clique para aplicar):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {availableCoupons.map((c) => {
                            const belowMin =
                                c.min_order_value != null &&
                                c.min_order_value > 0 &&
                                subtotal < c.min_order_value;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    disabled={subtotal <= 0 || loading}
                                    onClick={() => handleValidate(c.code)}
                                    title={c.name || c.code}
                                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                        belowMin
                                            ? 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                                            : 'border-amber-200 bg-amber-50/80 text-amber-950 hover:border-amber-400 hover:bg-amber-100/80'
                                    }`}
                                >
                                    <Ticket className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span className="font-mono font-extrabold">{c.code}</span>
                                    <span className="font-semibold text-amber-700">
                                        {c.formatted_discount}
                                    </span>
                                    {c.min_order_value != null && c.min_order_value > 0 && (
                                        <span className="text-[10px] text-slate-500">
                                            (mín. {formatBRL(c.min_order_value)})
                                        </span>
                                    )}
                                    {c.first_order_only && (
                                        <span className="rounded bg-purple-100 px-1 py-0.5 text-[10px] font-bold text-purple-700">
                                            1ª compra
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}
            <div className="flex gap-1.5">
                <div className="relative flex-1">
                    <Ticket className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={code}
                        onChange={(e) => {
                            setCode(e.target.value.toUpperCase());
                            if (error) setError(null);
                        }}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                handleValidate();
                            }
                        }}
                        placeholder="Ou digite um código (ex: 15OFF)"
                        disabled={subtotal <= 0}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-8 pr-3 py-2 font-mono text-xs font-bold uppercase text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:normal-case focus:border-amber-500 focus:bg-white focus:outline-none disabled:opacity-50"
                    />
                </div>
                <button
                    type="button"
                    onClick={() => handleValidate()}
                    disabled={!code.trim() || subtotal <= 0 || loading}
                    className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                    {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Aplicar'}
                </button>
            </div>
            {error && <p className="text-[11px] font-semibold text-rose-600">{error}</p>}
        </div>
    );
}
