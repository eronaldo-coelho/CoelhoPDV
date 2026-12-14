import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    Ticket,
    Plus,
    Search,
    Copy,
    Check,
    Edit3,
    Trash2,
    Power,
    Clock,
    Percent,
    DollarSign,
    Users,
    ShoppingBag,
    Sparkles,
    AlertTriangle,
    MessageCircle,
} from 'lucide-react';

interface CouponItem {
    id: number;
    code: string;
    name?: string | null;
    description?: string | null;
    discount_type: 'percentage' | 'fixed';
    discount_value: number;
    max_discount_amount?: number | null;
    min_order_value?: number | null;
    max_uses?: number | null;
    max_uses_per_customer?: number | null;
    used_count: number;
    first_order_only: boolean;
    applicable_channels: 'all' | 'pdv' | 'delivery';
    starts_at?: string | null;
    expires_at?: string | null;
    is_active: boolean;
    is_expired: boolean;
    is_exhausted: boolean;
    is_not_started: boolean;
    is_available: boolean;
    formatted_discount: string;
    total_discount_granted: number;
    created_at?: string | null;
}

interface Summary {
    total: number;
    active: number;
    totalRedemptions: number;
    totalDiscountGranted: number;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const formatDateTime = (iso?: string | null) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const channelLabel = (channel: string) => {
    if (channel === 'pdv') return 'Somente PDV';
    if (channel === 'delivery') return 'Somente Delivery';
    return 'PDV & Delivery';
};

export default function CouponsIndex({
    coupons = [],
    summary,
}: {
    coupons: CouponItem[];
    summary: Summary;
}) {
    const primary = 'var(--brand-primary)';

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'available' | 'paused' | 'expired' | 'exhausted'>('all');
    const [typeFilter, setTypeFilter] = useState<'all' | 'percentage' | 'fixed'>('all');
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<CouponItem | null>(null);

    const safeSummary = {
        total: summary?.total ?? coupons.length,
        active: summary?.active ?? coupons.filter((c) => c.is_available).length,
        totalRedemptions: summary?.totalRedemptions ?? 0,
        totalDiscountGranted: summary?.totalDiscountGranted ?? 0,
    };

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return coupons.filter((c) => {
            if (statusFilter === 'available' && !c.is_available) return false;
            if (statusFilter === 'paused' && c.is_active) return false;
            if (statusFilter === 'expired' && !c.is_expired) return false;
            if (statusFilter === 'exhausted' && !c.is_exhausted) return false;
            if (typeFilter !== 'all' && c.discount_type !== typeFilter) return false;

            if (!q) return true;
            return (
                c.code.toLowerCase().includes(q) ||
                (c.name || '').toLowerCase().includes(q) ||
                (c.description || '').toLowerCase().includes(q)
            );
        });
    }, [coupons, search, statusFilter, typeFilter]);

    const handleCopy = (coupon: CouponItem) => {
        navigator.clipboard?.writeText(coupon.code);
        setCopiedId(coupon.id);
        setTimeout(() => setCopiedId((prev) => (prev === coupon.id ? null : prev)), 1800);
    };

    const handleToggle = (coupon: CouponItem) => {
        router.patch(`/cupons/${coupon.id}/toggle`, {}, { preserveScroll: true });
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/cupons/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    const getStatusBadge = (c: CouponItem) => {
        if (!c.is_active) {
            return (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    Pausado
                </span>
            );
        }
        if (c.is_expired) {
            return (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                    Expirado
                </span>
            );
        }
        if (c.is_exhausted) {
            return (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                    Esgotado
                </span>
            );
        }
        if (c.is_not_started) {
            return (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                    Agendado
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Ativo
            </span>
        );
    };

    return (
        <AppLayout title="Cupons de Desconto">
            <Head title="Cupons de Desconto - CoelhoPDV" />

            <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-3">
                {/* Top Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                            href="/crm/recuperacao"
                            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                        >
                            <MessageCircle className="w-4 h-4" />
                            Recuperar Clientes no WhatsApp
                        </Link>
                        <Link
                            href="/cupons/criar"
                            style={{ backgroundColor: primary }}
                            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 transition-opacity"
                        >
                            <Plus className="w-4 h-4" />
                            Novo Cupom
                        </Link>
                    </div>
                </div>

                {/* KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Total de Cupons
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                            {safeSummary.total}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Ativos Agora
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-emerald-600 tabular-nums">
                            {safeSummary.active}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Usos Realizados
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                            {safeSummary.totalRedemptions}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Descontos Concedidos
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                            {formatBRL(safeSummary.totalDiscountGranted)}
                        </p>
                    </div>
                </div>

                {/* Filters */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
                    <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar por código (ex: 15OFF) ou nome..."
                            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
                        >
                            <option value="all">Todos os status</option>
                            <option value="available">Ativos e disponíveis</option>
                            <option value="paused">Pausados</option>
                            <option value="expired">Expirados</option>
                            <option value="exhausted">Esgotados</option>
                        </select>
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
                        >
                            <option value="all">Todos os tipos</option>
                            <option value="percentage">Porcentagem (%)</option>
                            <option value="fixed">Valor Fixo (R$)</option>
                        </select>
                    </div>
                </div>

                {/* Coupon List */}
                {filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-center lg:min-h-0 lg:flex-1">
                        <div className="mx-auto w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                            <Ticket className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-bold text-slate-900">
                            {coupons.length === 0 ? 'Nenhum cupom criado ainda' : 'Nenhum cupom encontrado'}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
                            {coupons.length === 0
                                ? 'Crie seu primeiro cupom como 15OFF ou VOLTA10 para atrair e recuperar clientes no PDV, Delivery e WhatsApp.'
                                : 'Tente ajustar os filtros ou buscar por outro código.'}
                        </p>
                        {coupons.length === 0 && (
                            <Link
                                href="/cupons/criar"
                                style={{ backgroundColor: primary }}
                                className="mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95"
                            >
                                <Plus className="w-4 h-4" />
                                Criar Primeiro Cupom
                            </Link>
                        )}
                    </div>
                ) : (
                    <div className="grid auto-rows-fr grid-cols-1 gap-4 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:overflow-y-auto xl:grid-cols-3">
                        {filtered.map((c) => {
                            const usagePercent =
                                c.max_uses && c.max_uses > 0
                                    ? Math.min(100, Math.round((c.used_count / c.max_uses) * 100))
                                    : null;

                            return (
                                <div
                                    key={c.id}
                                    className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
                                >
                                    <div className="space-y-3">
                                        {/* Header: Code + Status */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopy(c)}
                                                    title="Copiar código"
                                                    className="inline-flex items-center gap-1.5 rounded-xl border-2 border-dashed border-amber-300 bg-amber-50/70 px-3 py-1 font-mono text-sm font-extrabold tracking-wider text-amber-900 hover:bg-amber-100 transition-colors"
                                                >
                                                    {c.code}
                                                    {copiedId === c.id ? (
                                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                                    ) : (
                                                        <Copy className="w-3.5 h-3.5 text-amber-700" />
                                                    )}
                                                </button>
                                            </div>
                                            {getStatusBadge(c)}
                                        </div>

                                        {/* Discount highlight */}
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-700">
                                                    {c.discount_type === 'percentage' ? (
                                                        <Percent className="w-4 h-4" />
                                                    ) : (
                                                        <DollarSign className="w-4 h-4" />
                                                    )}
                                                </span>
                                                <span className="text-lg font-extrabold text-slate-900">
                                                    {c.formatted_discount} de desconto
                                                </span>
                                            </div>
                                            {c.name && (
                                                <p className="mt-1 text-sm font-semibold text-slate-700">
                                                    {c.name}
                                                </p>
                                            )}
                                            {c.description && (
                                                <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                                                    {c.description}
                                                </p>
                                            )}
                                        </div>

                                        {/* Rules pills */}
                                        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                                            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-700">
                                                <ShoppingBag className="w-3 h-3 text-slate-500" />
                                                {channelLabel(c.applicable_channels)}
                                            </span>
                                            {c.min_order_value != null && c.min_order_value > 0 && (
                                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-700">
                                                    Mín. {formatBRL(c.min_order_value)}
                                                </span>
                                            )}
                                            {c.max_uses_per_customer !== null && (
                                                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-slate-700">
                                                    <Users className="w-3 h-3 text-slate-500" />
                                                    Máx. {c.max_uses_per_customer}/cliente
                                                </span>
                                            )}
                                            {c.first_order_only && (
                                                <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2 py-1 text-purple-700">
                                                    <Sparkles className="w-3 h-3" />
                                                    1ª compra
                                                </span>
                                            )}
                                        </div>

                                        {/* Usage progress & validity */}
                                        <div className="space-y-2 pt-1 border-t border-slate-100">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-slate-500 font-medium">Usos</span>
                                                <span className="font-bold text-slate-800 tabular-nums">
                                                    {c.used_count} {c.max_uses ? `/ ${c.max_uses}` : '(ilimitado)'}
                                                </span>
                                            </div>
                                            {usagePercent !== null && (
                                                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full transition-all ${
                                                            usagePercent >= 100
                                                                ? 'bg-rose-500'
                                                                : usagePercent >= 80
                                                                  ? 'bg-amber-500'
                                                                  : 'bg-emerald-500'
                                                        }`}
                                                        style={{ width: `${usagePercent}%` }}
                                                    />
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between text-xs text-slate-500">
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="w-3.5 h-3.5" />
                                                    {c.expires_at
                                                        ? `Vence: ${formatDateTime(c.expires_at)}`
                                                        : 'Sem data de vencimento'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Actions */}
                                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                                        <button
                                            type="button"
                                            onClick={() => handleToggle(c)}
                                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                                                c.is_active
                                                    ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                            }`}
                                        >
                                            <Power className="w-3.5 h-3.5" />
                                            {c.is_active ? 'Pausar' : 'Ativar'}
                                        </button>

                                        <div className="flex items-center gap-1.5">
                                            <Link
                                                href={`/cupons/${c.id}/editar`}
                                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                                            >
                                                <Edit3 className="w-3.5 h-3.5" />
                                                Editar
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(c)}
                                                className="inline-flex items-center justify-center rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 transition-colors"
                                                title="Excluir cupom"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">
                                    Excluir cupom {deleteTarget.code}?
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Esta ação remove o cupom permanentemente. Os pedidos antigos que já usaram este cupom não serão alterados.
                                </p>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={confirmDelete}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
                            >
                                Excluir Cupom
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
