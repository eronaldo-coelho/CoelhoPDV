import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    MessageCircle,
    Ticket,
    Users,
    Send,
    Clock,
    CheckCircle2,
    AlertTriangle,
    ExternalLink,
    Plus,
    Search,
    Sparkles,
    History,
    Wifi,
    WifiOff,
    CheckSquare,
    Square,
} from 'lucide-react';

interface RecoveryCustomer {
    id: number;
    name: string;
    first_name: string;
    phone?: string | null;
    segment: string;
    orders_count: number;
    total_spent: number;
    last_order_at?: string | null;
    last_order_formatted?: string | null;
    days_inactive: number | null;
    last_recovery_at?: string | null;
    last_recovery_formatted?: string | null;
    last_recovery_coupon?: string | null;
    last_recovery_days_ago?: number | null;
}

interface ActiveCoupon {
    id: number;
    code: string;
    name?: string | null;
    discount_type: 'percentage' | 'fixed';
    discount_value: number;
    max_discount_amount?: number | null;
    min_order_value?: number | null;
    max_uses?: number | null;
    used_count: number;
    expires_at?: string | null;
    formatted_discount: string;
}

interface RecoveryLog {
    id: number;
    customer_name: string;
    phone: string;
    coupon_code?: string | null;
    days_inactive: number;
    status: 'sent' | 'failed';
    error_message?: string | null;
    sent_at?: string | null;
}

interface WhatsAppConnection {
    status: string;
    phone?: string | null;
    service_online: boolean;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const hasValidPhone = (phone?: string | null) => {
    if (!phone) return false;
    return phone.replace(/\D/g, '').length >= 10;
};

const buildWaMeUrl = (phone: string, text: string) => {
    const digits = phone.replace(/\D/g, '');
    const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
};

const TEMPLATES = [
    {
        label: 'Saudade + Cupom',
        text: 'Olá, {nome}! Faz {dias} dias que você não faz um pedido na {loja} e estamos com saudade! Preparamos o cupom exclusivo *{cupom}* ({desconto}) para você aproveitar hoje. Válido até {validade} ({minimo}). Te esperamos!',
    },
    {
        label: 'Urgência (Últimos dias)',
        text: 'Oi, {nome}! Liberamos um presente especial para você voltar a pedir na {loja}: use o código *{cupom}* e ganhe *{desconto}*! Mas corre, é válido só até {validade}.',
    },
    {
        label: 'VIP Personalizado',
        text: '{nome}, tudo bem? Você é um cliente especial da {loja}! Como já faz {dias} dias desde seu último pedido, separamos o cupom *{cupom}* com *{desconto}* para seu próximo pedido.',
    },
];

export default function CrmRecovery({
    customers = [],
    coupons = [],
    recentLogs = [],
    whatsappConnection,
    storeName = 'Nossa Loja',
}: {
    customers: RecoveryCustomer[];
    coupons: ActiveCoupon[];
    recentLogs: RecoveryLog[];
    whatsappConnection: WhatsAppConnection;
    storeName: string;
}) {
    const primary = 'var(--brand-primary)';
    const isConnected = whatsappConnection?.status === 'connected';

    const [minDaysInactive, setMinDaysInactive] = useState<number>(15);
    const [includeNeverBought, setIncludeNeverBought] = useState<boolean>(false);
    const [hideRecentlyContacted, setHideRecentlyContacted] = useState<boolean>(true);
    const [segmentFilter, setSegmentFilter] = useState<string>('all');
    const [search, setSearch] = useState<string>('');

    const [selectedCouponId, setSelectedCouponId] = useState<number | ''>(
        coupons.length > 0 ? coupons[0].id : ''
    );
    const [message, setMessage] = useState<string>(TEMPLATES[0].text);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [sending, setSending] = useState<boolean>(false);
    const [showLogs, setShowLogs] = useState<boolean>(false);

    const selectedCoupon = useMemo(
        () => coupons.find((c) => c.id === Number(selectedCouponId)) || null,
        [coupons, selectedCouponId]
    );

    useEffect(() => {
        if (selectedCouponId === '' && coupons.length > 0) {
            setSelectedCouponId(coupons[0].id);
        }
    }, [coupons, selectedCouponId]);

    const eligibleCustomers = useMemo(() => {
        const q = search.trim().toLowerCase();
        return customers.filter((c) => {
            if (c.days_inactive === null) {
                if (!includeNeverBought) return false;
            } else if (c.days_inactive < minDaysInactive) {
                return false;
            }

            if (
                hideRecentlyContacted &&
                c.last_recovery_days_ago !== null &&
                c.last_recovery_days_ago !== undefined &&
                c.last_recovery_days_ago < 7
            ) {
                return false;
            }

            if (segmentFilter !== 'all' && c.segment !== segmentFilter) return false;

            if (q) {
                const matchName = c.name.toLowerCase().includes(q);
                const matchPhone = (c.phone || '').toLowerCase().includes(q);
                if (!matchName && !matchPhone) return false;
            }

            return true;
        });
    }, [customers, minDaysInactive, includeNeverBought, hideRecentlyContacted, segmentFilter, search]);

    // Clean selection when filter changes
    useEffect(() => {
        const validIds = new Set(eligibleCustomers.map((c) => c.id));
        setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
    }, [eligibleCustomers]);

    const formatPreviewMessage = (customer?: RecoveryCustomer | null) => {
        const firstName = customer?.first_name || 'Maria';
        const fullName = customer?.name || 'Maria Silva';
        const days = customer?.days_inactive ?? minDaysInactive;
        const couponCode = selectedCoupon?.code || '[Selecione um cupom]';
        const discountText = selectedCoupon?.formatted_discount || 'desconto especial';
        const expiryText = selectedCoupon?.expires_at || 'por tempo limitado';
        const minOrderText =
            selectedCoupon?.min_order_value && selectedCoupon.min_order_value > 0
                ? `pedido mínimo ${formatBRL(selectedCoupon.min_order_value)}`
                : 'sem valor mínimo';

        return message
            .replaceAll('{nome}', firstName)
            .replaceAll('{nome_completo}', fullName)
            .replaceAll('{dias}', String(days))
            .replaceAll('{cupom}', couponCode)
            .replaceAll('{desconto}', discountText)
            .replaceAll('{validade}', expiryText)
            .replaceAll('{minimo}', minOrderText)
            .replaceAll('{loja}', storeName);
    };

    const previewCustomer = useMemo(() => {
        if (selectedIds.length > 0) {
            return eligibleCustomers.find((c) => c.id === selectedIds[0]) || eligibleCustomers[0] || null;
        }
        return eligibleCustomers[0] || null;
    }, [eligibleCustomers, selectedIds]);

    const selectableIds = useMemo(
        () => eligibleCustomers.filter((c) => hasValidPhone(c.phone)).map((c) => c.id),
        [eligibleCustomers]
    );

    const allSelected =
        selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id));

    const toggleAll = () => {
        if (allSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(selectableIds);
        }
    };

    const toggleOne = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const insertVariable = (token: string) => {
        setMessage((prev) => `${prev}${prev.endsWith(' ') || prev === '' ? '' : ' '}${token}`);
    };

    const handleSendCampaign = () => {
        if (selectedIds.length === 0 || sending) return;
        setSending(true);
        router.post(
            '/crm/recuperacao/enviar',
            {
                customer_ids: selectedIds,
                coupon_id: selectedCoupon ? selectedCoupon.id : null,
                message,
            },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedIds([]),
                onFinish: () => setSending(false),
            }
        );
    };

    return (
        <AppLayout title="Recuperação de Clientes (WhatsApp)">
            <Head title="Recuperação de Clientes - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setShowLogs((v) => !v)}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <History className="w-4 h-4" />
                            {showLogs ? 'Ocultar Histórico' : `Histórico (${recentLogs.length})`}
                        </button>
                        <Link
                            href="/cupons/criar"
                            style={{ backgroundColor: primary }}
                            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
                        >
                            <Plus className="w-4 h-4" />
                            Criar Novo Cupom
                        </Link>
                    </div>
                </div>

                {/* WhatsApp Status Banner */}
                <div
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isConnected
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                            : 'border-amber-200 bg-amber-50/70 text-amber-900'
                    }`}
                >
                    <div className="flex items-center gap-3">
                        <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                isConnected ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
                            }`}
                        >
                            {isConnected ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
                        </div>
                        <div>
                            <p className="text-sm font-bold">
                                {isConnected
                                    ? `WhatsApp Conectado ${whatsappConnection.phone ? `(${whatsappConnection.phone})` : ''}`
                                    : 'WhatsApp da loja desconectado para envio automático'}
                            </p>
                            <p className="text-xs opacity-85">
                                {isConnected
                                    ? 'Você pode disparar mensagens diretamente pelo sistema para todos os clientes selecionados.'
                                    : 'Conecte seu aparelho em WhatsApp -> QR Code para disparo em massa, ou use o botão "Abrir WhatsApp" em cada cliente.'}
                            </p>
                        </div>
                    </div>
                    {!isConnected && (
                        <Link
                            href="/whatsapp"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 shrink-0"
                        >
                            Conectar WhatsApp
                        </Link>
                    )}
                </div>

                {/* Main Grid: Left = Campaign Config, Right = Eligible Customers */}
                <div className="grid grid-cols-1 gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
                    {/* Left Column: Filters + Coupon + Message */}
                    <div className="lg:col-span-5 space-y-4">
                        {/* Step 1: Inactivity Filter */}
                        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
                            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                                <Clock className="w-4 h-4 text-amber-600" />
                                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                    1. Tempo sem comprar
                                </h2>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-2">
                                    Clientes que passaram de quantos dias sem comprar?
                                </label>
                                <div className="flex flex-wrap gap-1.5 mb-3">
                                    {[7, 15, 30, 60, 90].map((days) => (
                                        <button
                                            key={days}
                                            type="button"
                                            onClick={() => setMinDaysInactive(days)}
                                            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                                                minDaysInactive === days
                                                    ? 'bg-amber-500 text-white'
                                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                            }`}
                                        >
                                            {days}+ dias
                                        </button>
                                    ))}
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-slate-600">Personalizado:</span>
                                    <input
                                        type="number"
                                        min={1}
                                        max={3650}
                                        value={minDaysInactive}
                                        onChange={(e) =>
                                            setMinDaysInactive(Math.max(1, Number(e.target.value) || 1))
                                        }
                                        className="w-24 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-bold text-center focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                                    />
                                    <span className="text-xs text-slate-500">dias sem pedido</span>
                                </div>
                            </div>

                            <div className="space-y-2 pt-2 border-t border-slate-100">
                                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={hideRecentlyContacted}
                                        onChange={(e) => setHideRecentlyContacted(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-amber-600"
                                    />
                                    Ocultar quem já recebeu recuperação nos últimos 7 dias
                                </label>
                                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeNeverBought}
                                        onChange={(e) => setIncludeNeverBought(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 text-amber-600"
                                    />
                                    Incluir clientes cadastrados que nunca compraram
                                </label>
                            </div>
                        </div>

                        {/* Step 2: Coupon Selector */}
                        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div className="flex items-center gap-2">
                                    <Ticket className="w-4 h-4 text-amber-600" />
                                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                        2. Escolha o Cupom
                                    </h2>
                                </div>
                                <Link
                                    href="/cupons/criar"
                                    className="text-xs font-bold text-amber-600 hover:underline"
                                >
                                    + Novo cupom
                                </Link>
                            </div>

                            {coupons.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center space-y-2">
                                    <p className="text-xs text-slate-600 font-medium">
                                        Você ainda não tem cupons ativos disponíveis.
                                    </p>
                                    <Link
                                        href="/cupons/criar"
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        Criar Cupom Agora
                                    </Link>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <select
                                        value={selectedCouponId}
                                        onChange={(e) =>
                                            setSelectedCouponId(e.target.value ? Number(e.target.value) : '')
                                        }
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                                    >
                                        <option value="">Sem cupom (apenas mensagem)</option>
                                        {coupons.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.code} — {c.formatted_discount}
                                                {c.name ? ` (${c.name})` : ''}
                                            </option>
                                        ))}
                                    </select>

                                    {selectedCoupon && (
                                        <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-xs space-y-1">
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono font-extrabold text-amber-900 text-sm">
                                                    {selectedCoupon.code}
                                                </span>
                                                <span className="font-bold text-emerald-700">
                                                    {selectedCoupon.formatted_discount}
                                                </span>
                                            </div>
                                            <p className="text-slate-600">
                                                {selectedCoupon.min_order_value
                                                    ? `Pedido mín.: ${formatBRL(selectedCoupon.min_order_value)} • `
                                                    : 'Sem pedido mínimo • '}
                                                {selectedCoupon.expires_at
                                                    ? `Vence em ${selectedCoupon.expires_at}`
                                                    : 'Sem vencimento'}
                                                {selectedCoupon.max_uses
                                                    ? ` • Usos: ${selectedCoupon.used_count}/${selectedCoupon.max_uses}`
                                                    : ''}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Step 3: Message Template */}
                        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div className="flex items-center gap-2">
                                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                                    <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                                        3. Mensagem do WhatsApp
                                    </h2>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                {TEMPLATES.map((tpl) => (
                                    <button
                                        key={tpl.label}
                                        type="button"
                                        onClick={() => setMessage(tpl.text)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                                    >
                                        <Sparkles className="w-3 h-3 text-amber-500" />
                                        {tpl.label}
                                    </button>
                                ))}
                            </div>

                            <textarea
                                rows={5}
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                                placeholder="Escreva sua mensagem..."
                            />

                            <div className="flex flex-wrap gap-1">
                                {[
                                    '{nome}',
                                    '{dias}',
                                    '{cupom}',
                                    '{desconto}',
                                    '{validade}',
                                    '{minimo}',
                                    '{loja}',
                                ].map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => insertVariable(v)}
                                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                                    >
                                        {v}
                                    </button>
                                ))}
                            </div>

                            {/* Live Preview */}
                            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3.5 space-y-1">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                                    Prévia {previewCustomer ? `(${previewCustomer.name})` : '(Exemplo)'}
                                </p>
                                <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                                    {formatPreviewMessage(previewCustomer)}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Eligible Customers List */}
                    <div className="flex flex-col gap-4 lg:col-span-7 lg:min-h-0">
                        <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:flex-1">
                            {/* List Toolbar */}
                            <div className="p-4 border-b border-slate-100 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <Users className="w-4 h-4 text-slate-600" />
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Clientes Elegíveis ({eligibleCustomers.length})
                                        </h2>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={selectedIds.length === 0 || sending || !isConnected}
                                        onClick={handleSendCampaign}
                                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        {sending
                                            ? 'Enviando...'
                                            : `Enviar WhatsApp para Selecionados (${selectedIds.length})`}
                                    </button>
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
                                    <div className="relative flex-1">
                                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            placeholder="Buscar cliente por nome ou telefone..."
                                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                                        />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={segmentFilter}
                                            onChange={(e) => setSegmentFilter(e.target.value)}
                                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
                                        >
                                            <option value="all">Todos segmentos</option>
                                            <option value="vip">VIP</option>
                                            <option value="recorrente">Recorrente</option>
                                            <option value="novo">Novo</option>
                                        </select>
                                        <button
                                            type="button"
                                            onClick={toggleAll}
                                            disabled={selectableIds.length === 0}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                                        >
                                            {allSelected ? (
                                                <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                                            ) : (
                                                <Square className="w-3.5 h-3.5" />
                                            )}
                                            {allSelected ? 'Desmarcar' : 'Selecionar todos'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Customers Rows */}
                            {eligibleCustomers.length === 0 ? (
                                <div className="p-10 text-center space-y-2">
                                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                                    <p className="text-sm font-bold text-slate-900">
                                        Nenhum cliente encontrado com {minDaysInactive}+ dias sem comprar
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Tente diminuir a quantidade de dias ou desmarcar os filtros acima.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y divide-slate-100 overflow-visible lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                                    {eligibleCustomers.map((c) => {
                                        const validPhone = hasValidPhone(c.phone);
                                        const isChecked = selectedIds.includes(c.id);
                                        const personalMsg = formatPreviewMessage(c);

                                        return (
                                            <div
                                                key={c.id}
                                                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                                                    isChecked ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70'
                                                }`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <input
                                                        type="checkbox"
                                                        disabled={!validPhone}
                                                        checked={isChecked}
                                                        onChange={() => toggleOne(c.id)}
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 disabled:opacity-30"
                                                    />
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <Link
                                                                href={`/crm/clientes/${c.id}`}
                                                                className="text-sm font-bold text-slate-900 hover:underline"
                                                            >
                                                                {c.name}
                                                            </Link>
                                                            {c.days_inactive !== null ? (
                                                                <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                                                    {c.days_inactive} dias sem comprar
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                                                                    Nunca comprou
                                                                </span>
                                                            )}
                                                            {c.last_recovery_formatted && (
                                                                <span className="inline-flex items-center rounded-full bg-sky-50 border border-sky-200 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                                                    Enviado em {c.last_recovery_formatted}
                                                                    {c.last_recovery_coupon
                                                                        ? ` (${c.last_recovery_coupon})`
                                                                        : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                                                            <span>
                                                                {validPhone ? c.phone : 'Sem telefone válido'}
                                                            </span>
                                                            <span>•</span>
                                                            <span>
                                                                {c.orders_count} pedido(s) • LTV{' '}
                                                                {formatBRL(c.total_spent)}
                                                            </span>
                                                            {c.last_order_formatted && (
                                                                <>
                                                                    <span>•</span>
                                                                    <span>Último: {c.last_order_formatted}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                {validPhone && c.phone && (
                                                    <a
                                                        href={buildWaMeUrl(c.phone, personalMsg)}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 shrink-0 self-start sm:self-center"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                        Abrir WhatsApp
                                                    </a>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Recent Recovery Logs */}
                        {showLogs && (
                            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-3">
                                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <History className="w-4 h-4 text-slate-500" />
                                    Histórico Recente de Envios
                                </h3>
                                {recentLogs.length === 0 ? (
                                    <p className="text-xs text-slate-500">
                                        Nenhuma mensagem de recuperação enviada ainda.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                                        {recentLogs.map((log) => (
                                            <div
                                                key={log.id}
                                                className="py-2.5 flex items-center justify-between gap-2 text-xs"
                                            >
                                                <div>
                                                    <p className="font-bold text-slate-800">
                                                        {log.customer_name}{' '}
                                                        <span className="font-normal text-slate-500">
                                                            ({log.phone})
                                                        </span>
                                                    </p>
                                                    <p className="text-slate-500">
                                                        {log.coupon_code ? `Cupom: ${log.coupon_code} • ` : ''}
                                                        {log.sent_at}
                                                        {log.error_message ? ` • ${log.error_message}` : ''}
                                                    </p>
                                                </div>
                                                <span
                                                    className={`rounded-full px-2 py-0.5 font-bold ${
                                                        log.status === 'sent'
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-rose-50 text-rose-700'
                                                    }`}
                                                >
                                                    {log.status === 'sent' ? 'Enviado' : 'Falhou'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
