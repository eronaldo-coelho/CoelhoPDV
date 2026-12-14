import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    Ticket,
    Percent,
    DollarSign,
    Wand2,
    Calendar,
    ShieldCheck,
    Sparkles,
} from 'lucide-react';

interface CouponFormData {
    id?: number;
    code: string;
    name?: string | null;
    description?: string | null;
    discount_type: 'percentage' | 'fixed';
    discount_value: number | string;
    max_discount_amount?: number | string | null;
    min_order_value?: number | string | null;
    max_uses?: number | string | null;
    max_uses_per_customer?: number | string | null;
    used_count?: number;
    first_order_only: boolean;
    applicable_channels: 'all' | 'pdv' | 'delivery';
    starts_at?: string | null;
    expires_at?: string | null;
    is_active: boolean;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const toLocalDatetimeValue = (date: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function CouponForm({ coupon }: { coupon: CouponFormData | null }) {
    const isEdit = Boolean(coupon?.id);
    const primary = 'var(--brand-primary)';

    const { data, setData, post, put, processing, errors } = useForm({
        code: coupon?.code ?? '',
        name: coupon?.name ?? '',
        description: coupon?.description ?? '',
        discount_type: coupon?.discount_type ?? 'percentage',
        discount_value: coupon?.discount_value ?? '10',
        max_discount_amount: coupon?.max_discount_amount ?? '',
        min_order_value: coupon?.min_order_value ?? '',
        max_uses: coupon?.max_uses ?? '',
        max_uses_per_customer: coupon?.max_uses_per_customer ?? '',
        first_order_only: coupon?.first_order_only ?? false,
        applicable_channels: coupon?.applicable_channels ?? 'all',
        starts_at: coupon?.starts_at ?? '',
        expires_at: coupon?.expires_at ?? '',
        is_active: coupon?.is_active ?? true,
    });

    const generateRandomCode = () => {
        const prefixes = ['VOLTA', 'PROMO', 'VIP', 'COELHO', 'OFF'];
        const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        const val = Math.round(Number(data.discount_value) || 10);
        const suffix = Math.random().toString(36).substring(2, 5).toUpperCase();
        setData('code', `${prefix}${val}${suffix}`);
    };

    const setExpiryPresetDays = (days: number) => {
        const d = new Date();
        d.setDate(d.getDate() + days);
        d.setHours(23, 59, 0, 0);
        setData('expires_at', toLocalDatetimeValue(d));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEdit && coupon?.id) {
            put(`/cupons/${coupon.id}`);
        } else {
            post('/cupons');
        }
    };

    const numericValue = Number(data.discount_value) || 0;
    const numericMaxDiscount = Number(data.max_discount_amount) || 0;
    const numericMinOrder = Number(data.min_order_value) || 0;

    return (
        <AppLayout title={isEdit ? `Editar Cupom ${coupon?.code}` : 'Novo Cupom'}>
            <Head title={`${isEdit ? 'Editar Cupom' : 'Novo Cupom'} - CoelhoPDV`} />

            <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col">
                <form onSubmit={handleSubmit} className="grid flex-1 grid-cols-1 items-start gap-3 lg:grid-cols-3">
                    <div className="grid items-start gap-3 lg:col-span-2 xl:grid-cols-2">
                        {/* 1. Identificação e Código */}
                        <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-xs xl:col-span-2">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <Ticket className="w-4 h-4 text-amber-600" />
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                    1. Código e Identificação
                                </h2>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Código do Cupom *
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            value={data.code}
                                            onChange={(e) =>
                                                setData(
                                                    'code',
                                                    e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '')
                                                )
                                            }
                                            placeholder="Ex: 15OFF, CODIGO15, VOLTA10"
                                            maxLength={40}
                                            className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm font-bold tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={generateRandomCode}
                                            title="Gerar código aleatório"
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                                        >
                                            <Wand2 className="w-3.5 h-3.5" />
                                            Gerar
                                        </button>
                                    </div>
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Apenas letras, números, hífen (-) ou underline (_).
                                    </p>
                                    {errors.code && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">{errors.code}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Nome da Campanha (opcional)
                                    </label>
                                    <input
                                        type="text"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="Ex: Recuperação 15 dias sem comprar"
                                        maxLength={120}
                                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    />
                                    {errors.name && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">{errors.name}</p>
                                    )}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                    Descrição / Observação interna (opcional)
                                </label>
                                <textarea
                                    rows={1}
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    placeholder="Ex: Cupom enviado pelo WhatsApp para clientes inativos..."
                                    maxLength={500}
                                    className="w-full resize-y rounded-xl border border-slate-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                />
                            </div>
                        </div>

                        {/* 2. Tipo e Valores */}
                        <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-xs">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <Percent className="w-4 h-4 text-amber-600" />
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                    2. Tipo e Regras de Valor
                                </h2>
                            </div>

                            <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
                                <button
                                    type="button"
                                    onClick={() => setData('discount_type', 'percentage')}
                                    className={`flex items-center gap-2 rounded-xl border-2 p-2 text-left transition-all ${
                                        data.discount_type === 'percentage'
                                            ? 'border-amber-500 bg-amber-50/60'
                                            : 'border-slate-200 hover:border-slate-300'
                                    }`}
                                >
                                    <div
                                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                            data.discount_type === 'percentage'
                                                ? 'bg-amber-500 text-white'
                                                : 'bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        <Percent className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-900">Porcentagem (%)</p>
                                        <p className="text-xs text-slate-500">Ex: 10%, 15%, 20% OFF</p>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setData('discount_type', 'fixed')}
                                    className={`flex items-center gap-2 rounded-xl border-2 p-2 text-left transition-all ${
                                        data.discount_type === 'fixed'
                                            ? 'border-amber-500 bg-amber-50/60'
                                            : 'border-slate-200 hover:border-slate-300'
                                    }`}
                                >
                                    <div
                                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                            data.discount_type === 'fixed'
                                                ? 'bg-amber-500 text-white'
                                                : 'bg-slate-100 text-slate-600'
                                        }`}
                                    >
                                        <DollarSign className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-900">Valor Fixo (R$)</p>
                                        <p className="text-xs text-slate-500">Ex: R$ 15,00 de desconto</p>
                                    </div>
                                </button>
                            </div>

                            <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        {data.discount_type === 'percentage'
                                            ? 'Porcentagem de Desconto (%) *'
                                            : 'Valor do Desconto (R$) *'}
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0.01"
                                        max={data.discount_type === 'percentage' ? '100' : undefined}
                                        value={data.discount_value}
                                        onChange={(e) => setData('discount_value', e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                        required
                                    />
                                    {errors.discount_value && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">
                                            {errors.discount_value}
                                        </p>
                                    )}
                                </div>

                                {data.discount_type === 'percentage' && (
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                            Desconto Máximo / Teto (R$)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            value={data.max_discount_amount ?? ''}
                                            onChange={(e) => setData('max_discount_amount', e.target.value)}
                                            placeholder="Sem teto"
                                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                        />
                                        <p className="mt-1 text-[11px] text-slate-400">
                                            Limita o desconto máximo em R$.
                                        </p>
                                        {errors.max_discount_amount && (
                                            <p className="mt-1 text-xs font-semibold text-rose-600">
                                                {errors.max_discount_amount}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="xl:col-span-2">
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Valor Mínimo do Pedido (R$)
                                    </label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={data.min_order_value ?? ''}
                                        onChange={(e) => setData('min_order_value', e.target.value)}
                                        placeholder="Sem mínimo"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    />
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Subtotal mínimo para aceitar o cupom.
                                    </p>
                                    {errors.min_order_value && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">
                                            {errors.min_order_value}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 3. Limites de Uso & Restrições */}
                        <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-xs">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
                                <ShieldCheck className="w-4 h-4 text-amber-600" />
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                    3. Limites de Uso e Restrições
                                </h2>
                            </div>

                            <div className="grid grid-cols-1 gap-2 xl:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Limite Total de Usos
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={data.max_uses ?? ''}
                                        onChange={(e) => setData('max_uses', e.target.value)}
                                        placeholder="Ilimitado"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    />
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Ex: 50 primeiros pedidos.
                                    </p>
                                    {errors.max_uses && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">{errors.max_uses}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Limite por Cliente
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        step="1"
                                        value={data.max_uses_per_customer ?? ''}
                                        onChange={(e) => setData('max_uses_per_customer', e.target.value)}
                                        placeholder="Ilimitado"
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    />
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Ex: 1 = uso único por cliente.
                                    </p>
                                    {errors.max_uses_per_customer && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">
                                            {errors.max_uses_per_customer}
                                        </p>
                                    )}
                                </div>

                                <div className="xl:col-span-2">
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Canal Permitido
                                    </label>
                                    <select
                                        value={data.applicable_channels}
                                        onChange={(e) =>
                                            setData(
                                                'applicable_channels',
                                                e.target.value as 'all' | 'pdv' | 'delivery'
                                            )
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    >
                                        <option value="all">Todos (PDV e Delivery)</option>
                                        <option value="pdv">Somente PDV (Balcão)</option>
                                        <option value="delivery">Somente Delivery</option>
                                    </select>
                                </div>
                            </div>

                            <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-2.5 cursor-pointer hover:bg-slate-50">
                                <input
                                    type="checkbox"
                                    checked={data.first_order_only}
                                    onChange={(e) => setData('first_order_only', e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                                />
                                <div>
                                    <p className="text-sm font-bold text-slate-800">
                                        Válido apenas para a primeira compra do cliente
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Ideal para cupons de boas-vindas (ex: BEMVINDO10). Exige cliente selecionado no pedido.
                                    </p>
                                </div>
                            </label>
                        </div>

                        {/* 4. Validade / Vencimento */}
                        <div className="space-y-2 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-xs xl:col-span-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-amber-600" />
                                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                        4. Validade e Vencimento
                                    </h2>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {[7, 15, 30].map((d) => (
                                        <button
                                            key={d}
                                            type="button"
                                            onClick={() => setExpiryPresetDays(d)}
                                            className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                                        >
                                            +{d} dias
                                        </button>
                                    ))}
                                    {data.expires_at && (
                                        <button
                                            type="button"
                                            onClick={() => setData('expires_at', '')}
                                            className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100"
                                        >
                                            Sem vencimento
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Data de Início (opcional)
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={data.starts_at ?? ''}
                                        onChange={(e) => setData('starts_at', e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                                        Data de Vencimento (opcional)
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={data.expires_at ?? ''}
                                        onChange={(e) => setData('expires_at', e.target.value)}
                                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                                    />
                                    {errors.expires_at && (
                                        <p className="mt-1 text-xs font-semibold text-rose-600">
                                            {errors.expires_at}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <label className="flex items-start gap-2 rounded-xl border border-slate-200 p-2.5 cursor-pointer hover:bg-slate-50">
                                <input
                                    type="checkbox"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                />
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Cupom ativo</p>
                                    <p className="text-xs text-slate-500">
                                        Desmarque se quiser salvar como rascunho/pausado por enquanto.
                                    </p>
                                </div>
                            </label>
                        </div>
                    </div>

                    {/* Right Sidebar: Live Preview & Submit */}
                    <div className="lg:col-span-1">
                        <div className="sticky top-20 flex h-fit flex-col space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                                <Sparkles className="w-4 h-4 text-amber-500" />
                                Pré-visualização do Cupom
                            </div>

                            <div className="space-y-1.5 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/50 p-3 text-center">
                                <p className="font-mono text-lg font-extrabold tracking-widest text-amber-900">
                                    {data.code || 'SEUCODIGO'}
                                </p>
                                <p className="text-base font-extrabold text-slate-900">
                                    {data.discount_type === 'percentage'
                                        ? `${numericValue}% OFF`
                                        : `${formatBRL(numericValue)} OFF`}
                                </p>
                                {data.name && (
                                    <p className="text-xs font-semibold text-slate-600">{data.name}</p>
                                )}
                            </div>

                            <ul className="space-y-1.5 text-xs text-slate-600">
                                <li className="flex justify-between">
                                    <span>Teto máximo:</span>
                                    <span className="font-bold text-slate-900">
                                        {data.discount_type === 'percentage' && numericMaxDiscount > 0
                                            ? formatBRL(numericMaxDiscount)
                                            : 'Sem teto'}
                                    </span>
                                </li>
                                <li className="flex justify-between">
                                    <span>Pedido mínimo:</span>
                                    <span className="font-bold text-slate-900">
                                        {numericMinOrder > 0 ? formatBRL(numericMinOrder) : 'Sem mínimo'}
                                    </span>
                                </li>
                                <li className="flex justify-between">
                                    <span>Limite total:</span>
                                    <span className="font-bold text-slate-900">
                                        {data.max_uses ? `${data.max_uses} usos` : 'Ilimitado'}
                                    </span>
                                </li>
                                <li className="flex justify-between">
                                    <span>Por cliente:</span>
                                    <span className="font-bold text-slate-900">
                                        {data.max_uses_per_customer
                                            ? `${data.max_uses_per_customer}x`
                                            : 'Ilimitado'}
                                    </span>
                                </li>
                                <li className="flex justify-between">
                                    <span>Canal:</span>
                                    <span className="font-bold text-slate-900">
                                        {data.applicable_channels === 'all'
                                            ? 'PDV & Delivery'
                                            : data.applicable_channels === 'pdv'
                                              ? 'Somente PDV'
                                              : 'Somente Delivery'}
                                    </span>
                                </li>
                                <li className="flex justify-between">
                                    <span>Vencimento:</span>
                                    <span className="font-bold text-slate-900">
                                        {data.expires_at
                                            ? new Date(data.expires_at).toLocaleDateString('pt-BR')
                                            : 'Sem validade'}
                                    </span>
                                </li>
                            </ul>

                            <div className="pt-1 space-y-2">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    style={{ backgroundColor: primary }}
                                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition-opacity"
                                >
                                                                        Salvar
                                </button>
                                <Link
                                    href="/cupons"
                                    className="w-full inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Cancelar
                                </Link>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
