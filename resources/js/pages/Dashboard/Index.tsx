import React, { useState, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    ShoppingCart,
    Truck,
    Users,
    Package,
    AlertTriangle,
    Plus,
    Clock,
    Store,
    MessageCircle,
    PieChart,
    DollarSign,
    ShoppingBag,
    ChevronRight,
    ArrowDownRight,
    ArrowUpRight,
    BarChart3,
    CreditCard,
} from 'lucide-react';

interface OrderItem {
    id: number;
    code: string;
    channel: string;
    status: string;
    total: number;
    created_at: string;
    customer?: { name: string } | null;
}

interface DashboardProps {
    kpis: {
        todayRevenue: number;
        todayCount: number;
        averageTicket: number;
        pdvRevenue: number;
        deliveryRevenue: number;
        activeDeliveryCount: number;
        lowStockCount: number;
    };
    recentOrders: OrderItem[];
    salesByDay: { date: string; label: string; revenue: number; orders: number }[];
    weeklySummary: {
        revenue: number;
        previousPeriodRevenue: number;
        changePercentage: number | null;
    };
    channelBreakdown: { channel: string; revenue: number; count: number }[];
    topProducts: { product_name: string; total_qty: number; total_revenue: number }[];
    paymentBreakdown: { method: string | null; total: number; count: number }[];
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const formatCompactBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        notation: 'compact',
        maximumFractionDigits: 1,
    }).format(value || 0);

const formatOrderTime = (dateStr: string) => {
    if (!dateStr) return '--:--';
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return dateStr;
    return new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
};

const paymentMethodLabels: Record<string, string> = {
    dinheiro: 'Dinheiro',
    pix: 'Pix',
    credito: 'Crédito',
    debito: 'Débito',
    credit_card: 'Crédito',
    debit_card: 'Débito',
    mercadopago_point: 'Maquininha Mercado Pago',
};

const getPaymentMethodLabel = (method: string | null) => {
    if (!method) return 'Não informado';
    return paymentMethodLabels[method.toLowerCase()] || method;
};

const RevenueChart = ({
    salesByDay,
}: {
    salesByDay: DashboardProps['salesByDay'];
}) => {
    const maxRevenue = Math.max(...salesByDay.map((day) => day.revenue), 1);
    const points = salesByDay.map((day, index) => ({
        ...day,
        x: 24 + index * 52,
        y: 125 - (day.revenue / maxRevenue) * 94,
    }));
    const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
    const areaPath = points.length > 0
        ? `${linePath} L ${points[points.length - 1].x} 130 L ${points[0].x} 130 Z`
        : '';

    return (
        <div className="w-full">
            <svg
                viewBox="0 0 360 160"
                className="w-full"
                role="img"
                aria-label="Faturamento diário dos últimos sete dias"
            >
                <defs>
                    <linearGradient id="dashboard-revenue-area" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
                    </linearGradient>
                </defs>
                {[30, 62, 94, 126].map((y) => (
                    <line key={y} x1="12" x2="348" y1={y} y2={y} stroke="#e9e5f1" strokeDasharray="4 6" />
                ))}
                {areaPath && <path d={areaPath} fill="url(#dashboard-revenue-area)" />}
                {linePath && (
                    <path d={linePath} fill="none" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                )}
                {points.map((point) => (
                    <g key={point.date}>
                        <circle cx={point.x} cy={point.y} r="4" fill="white" stroke="#7c3aed" strokeWidth="2.5">
                            <title>{`${point.label}: ${formatBRL(point.revenue)} · ${point.orders} pedidos`}</title>
                        </circle>
                        <text x={point.x} y="153" textAnchor="middle" className="fill-slate-400 text-[10px]">
                            {point.label}
                        </text>
                    </g>
                ))}
            </svg>
        </div>
    );
};

interface DonutSegment {
    label: string;
    value: number;
    color: string;
    detail?: string;
}

const DonutChart = ({
    data,
    centerValue,
    centerLabel,
}: {
    data: DonutSegment[];
    centerValue: string;
    centerLabel: string;
}) => {
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    const total = data.reduce((sum, segment) => sum + segment.value, 0);
    let offset = 0;

    return (
        <div className="flex items-center gap-3">
            <div className="relative h-40 w-40 shrink-0">
                <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" role="img" aria-label={`${centerLabel}: ${centerValue}`}>
                    <circle cx="56" cy="56" r={radius} fill="none" stroke="#f1eff5" strokeWidth="15" />
                    {total > 0 && data.map((segment) => {
                        const length = (segment.value / total) * circumference;
                        const segmentOffset = offset;
                        offset += length;

                        return (
                            <circle
                                key={segment.label}
                                cx="56"
                                cy="56"
                                r={radius}
                                fill="none"
                                stroke={segment.color}
                                strokeWidth="15"
                                strokeDasharray={`${length} ${circumference - length}`}
                                strokeDashoffset={-segmentOffset}
                                strokeLinecap="butt"
                            >
                                <title>{`${segment.label}: ${segment.detail ?? formatBRL(segment.value)}`}</title>
                            </circle>
                        );
                    })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="max-w-[104px] truncate text-sm font-black text-slate-900">{centerValue}</span>
                    <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">{centerLabel}</span>
                </div>
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
                {data.length === 0 || total === 0 ? (
                    <p className="text-xs leading-relaxed text-slate-400">Ainda não há dados para este período.</p>
                ) : data.map((segment) => {
                    const share = Math.round((segment.value / total) * 100);

                    return (
                        <div key={segment.label} className="min-w-0">
                            <div className="flex items-center gap-2">
                                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
                                <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-slate-600">{segment.label}</span>
                                <span className="shrink-0 text-[11px] font-bold text-slate-800">{share}%</span>
                            </div>
                            <p className="ml-4 mt-0.5 truncate text-[10px] text-slate-400">{segment.detail ?? formatBRL(segment.value)}</p>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

const getStatusBadge = (status: string) => {
    const normalized = (status || '').toLowerCase();
    const map: Record<string, { label: string; classes: string; dot: string }> = {
        completed: {
            label: 'Concluído',
            classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
            dot: 'bg-emerald-500',
        },
        paid: {
            label: 'Pago',
            classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
            dot: 'bg-emerald-500',
        },
        delivered: {
            label: 'Entregue',
            classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
            dot: 'bg-emerald-500',
        },
        pending: {
            label: 'Pendente',
            classes: 'bg-amber-50 text-amber-700 border-amber-200/80',
            dot: 'bg-amber-500',
        },
        preparing: {
            label: 'Em preparo',
            classes: 'bg-violet-50 text-violet-700 border-violet-200/80',
            dot: 'bg-violet-500',
        },
        delivering: {
            label: 'Em rota',
            classes: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
            dot: 'bg-indigo-500',
        },
        out_for_delivery: {
            label: 'Em rota',
            classes: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
            dot: 'bg-indigo-500',
        },
        canceled: {
            label: 'Cancelado',
            classes: 'bg-rose-50 text-rose-700 border-rose-200/80',
            dot: 'bg-rose-500',
        },
        cancelled: {
            label: 'Cancelado',
            classes: 'bg-rose-50 text-rose-700 border-rose-200/80',
            dot: 'bg-rose-500',
        },
    };

    return (
        map[normalized] || {
            label: status || 'Registrado',
            classes: 'bg-slate-100 text-slate-700 border-slate-200',
            dot: 'bg-slate-400',
        }
    );
};

export default function Dashboard({
    kpis,
    recentOrders = [],
    salesByDay = [],
    weeklySummary,
    channelBreakdown = [],
    topProducts = [],
    paymentBreakdown = [],
}: DashboardProps) {
    const [channelFilter, setChannelFilter] = useState<'all' | 'pdv' | 'delivery'>('all');

    const safeKpis = {
        todayRevenue: kpis?.todayRevenue ?? 0,
        todayCount: kpis?.todayCount ?? 0,
        averageTicket: kpis?.averageTicket ?? 0,
        pdvRevenue: kpis?.pdvRevenue ?? 0,
        deliveryRevenue: kpis?.deliveryRevenue ?? 0,
        activeDeliveryCount: kpis?.activeDeliveryCount ?? 0,
        lowStockCount: kpis?.lowStockCount ?? 0,
    };

    const filteredOrders = useMemo(() => {
        if (channelFilter === 'all') return recentOrders;
        if (channelFilter === 'delivery') {
            return recentOrders.filter((o) => o.channel === 'delivery');
        }
        return recentOrders.filter((o) => o.channel !== 'delivery');
    }, [recentOrders, channelFilter]);

    const channelStats = useMemo(() => {
        const delivery = channelBreakdown.find((item) => item.channel === 'delivery');
        const pdv = channelBreakdown.find((item) => item.channel === 'pdv');

        return {
            deliveryRevenue: Number(delivery?.revenue ?? 0),
            deliveryCount: Number(delivery?.count ?? 0),
            pdvRevenue: Number(pdv?.revenue ?? 0),
            pdvCount: Number(pdv?.count ?? 0),
        };
    }, [channelBreakdown]);

    const bestSalesDay = [...salesByDay].sort((first, second) => second.revenue - first.revenue)[0];
    const weeklyOrderCount = salesByDay.reduce((total, day) => total + day.orders, 0);
    const channelChartData = [
        { label: 'PDV / balcão', value: channelStats.pdvRevenue, color: '#10b981', detail: `${channelStats.pdvCount} pedidos · ${formatBRL(channelStats.pdvRevenue)}` },
        { label: 'Delivery', value: channelStats.deliveryRevenue, color: '#7c3aed', detail: `${channelStats.deliveryCount} pedidos · ${formatBRL(channelStats.deliveryRevenue)}` },
    ];
    const paymentColors = ['#7c3aed', '#06b6d4', '#f59e0b', '#ec4899', '#10b981'];
    const paymentChartData = paymentBreakdown.map((payment, index) => ({
        label: getPaymentMethodLabel(payment.method),
        value: Number(payment.total),
        color: paymentColors[index % paymentColors.length],
        detail: `${payment.count} ${payment.count === 1 ? 'pedido' : 'pedidos'} · ${formatBRL(Number(payment.total))}`,
    }));
    const topProductsMaxQuantity = Math.max(...topProducts.map((product) => Number(product.total_qty)), 1);

    const kpiCards = [
        {
            title: 'Faturamento Hoje',
            value: formatBRL(safeKpis.todayRevenue),
            meta: safeKpis.todayCount > 0 ? `${safeKpis.todayCount} pedidos` : null,
            icon: DollarSign,
            iconBg: 'bg-emerald-50 text-emerald-600',
            href: '/pdv',
        },
        {
            title: 'Pedidos Hoje',
            value: String(safeKpis.todayCount),
            meta: `Ticket ${formatBRL(safeKpis.averageTicket)}`,
            icon: ShoppingBag,
            iconBg: 'bg-violet-50 text-violet-600',
            href: '/delivery',
        },
        {
            title: 'Delivery Ativos',
            value: String(safeKpis.activeDeliveryCount),
            meta: null,
            icon: Truck,
            iconBg: 'bg-amber-50 text-amber-600',
            href: '/delivery',
        },
        {
            title: 'Faturamento PDV',
            value: formatBRL(safeKpis.pdvRevenue),
            meta: null,
            icon: Store,
            iconBg: 'bg-indigo-50 text-indigo-600',
            href: '/pdv',
        },
        {
            title: 'Estoque Baixo',
            value: String(safeKpis.lowStockCount),
            meta: null,
            icon: AlertTriangle,
            iconBg: safeKpis.lowStockCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-500',
            href: '/estoque',
        },
    ];

    const quickActions = [
        { title: 'Abrir PDV', href: '/pdv', icon: ShoppingCart, primary: true },
        { title: 'Gestor Delivery', href: '/delivery', icon: Truck },
        { title: 'Novo Delivery', href: '/delivery/novo', icon: Plus },
        { title: 'Produtos', href: '/estoque', icon: Package },
        { title: 'Clientes', href: '/crm', icon: Users },
        { title: 'WhatsApp', href: '/whatsapp', icon: MessageCircle },
    ];

    return (
        <AppLayout title="Dashboard">
            <Head title="Dashboard" />

            <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-1 py-2 sm:px-2">
                {/* Quick Action Pills */}
                <div className="flex flex-wrap items-center gap-2">
                    {quickActions.map((action) => {
                        const Icon = action.icon;
                        return (
                            <Link
                                key={action.title}
                                href={action.href}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all active:scale-[0.98] ${
                                    action.primary
                                        ? 'bg-violet-700 hover:bg-violet-800 text-white shadow-sm'
                                        : 'bg-white hover:bg-violet-50 text-slate-700 hover:text-violet-800 border border-[#ebe5f5] shadow-2xs'
                                }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                <span>{action.title}</span>
                            </Link>
                        );
                    })}
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <Link
                                key={card.title}
                                href={card.href}
                                className="group bg-white rounded-2xl border border-[#ebe5f5] p-4 shadow-2xs hover:border-violet-300 hover:shadow-md transition-all flex flex-col justify-between"
                            >
                                <div className="flex items-center justify-between gap-2 mb-3">
                                    <span className="text-xs font-semibold text-slate-500 group-hover:text-slate-700 transition-colors">
                                        {card.title}
                                    </span>
                                    <div
                                        className={`w-8 h-8 rounded-full ${card.iconBg} flex items-center justify-center shrink-0`}
                                    >
                                        <Icon className="w-4 h-4" />
                                    </div>
                                </div>
                                <div className="flex items-baseline justify-between gap-2">
                                    <p className="text-2xl font-extrabold text-slate-900 tracking-tight">
                                        {card.value}
                                    </p>
                                    {card.meta && (
                                        <span className="text-[11px] font-medium text-emerald-700">
                                            {card.meta}
                                        </span>
                                    )}
                                </div>
                            </Link>
                        );
                    })}
                </div>

                <section className="grid auto-rows-fr grid-cols-1 items-stretch gap-4 sm:grid-cols-2 2xl:grid-cols-4">
                    <article className="flex h-full min-h-[300px] flex-col rounded-2xl border border-[#ebe5f5] bg-white p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4 text-violet-600" />
                                    <h2 className="text-sm font-bold text-slate-900">Faturamento</h2>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500">Últimos 7 dias</p>
                            </div>
                            <span className="rounded-lg bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700">{weeklyOrderCount} pedidos</span>
                        </div>
                        <div className="mt-3 flex items-end justify-between gap-2">
                            <p className="text-2xl font-black tracking-tight text-slate-900">{formatBRL(weeklySummary?.revenue ?? 0)}</p>
                            <div className="flex shrink-0 items-center gap-1 text-[10px] font-bold">
                                {weeklySummary?.changePercentage !== null && weeklySummary?.changePercentage !== undefined ? (
                                    <>
                                        {weeklySummary.changePercentage >= 0 ? <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" /> : <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" />}
                                        <span className={weeklySummary.changePercentage >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                                            {weeklySummary.changePercentage > 0 ? '+' : ''}{weeklySummary.changePercentage}%
                                        </span>
                                    </>
                                ) : <span className="text-slate-400">Sem comparação</span>}
                            </div>
                        </div>
                        <div className="mt-auto pt-5">
                            <RevenueChart salesByDay={salesByDay} />
                        </div>
                        <p className="mt-2 border-t border-slate-100 pt-3 text-[10px] text-slate-500">
                            {bestSalesDay ? `Pico: ${bestSalesDay.label} · ${formatBRL(bestSalesDay.revenue)}` : 'Sem vendas no período'} · comparação com os 7 dias anteriores
                        </p>
                    </article>

                    <article className="flex h-full min-h-[300px] flex-col rounded-2xl border border-[#ebe5f5] bg-white p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-2">
                                    <Store className="h-4 w-4 text-violet-600" />
                                    <h2 className="text-sm font-bold text-slate-900">Canais de venda</h2>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500">Participação no faturamento de hoje</p>
                            </div>
                            <PieChart className="h-4 w-4 text-slate-300" />
                        </div>
                        <div className="my-auto py-2">
                            <DonutChart data={channelChartData} centerValue={formatCompactBRL(safeKpis.todayRevenue)} centerLabel="hoje" />
                        </div>
                        <p className="border-t border-slate-100 pt-3 text-[10px] text-slate-500">
                            Ticket médio: <span className="font-bold text-slate-700">{formatBRL(safeKpis.averageTicket)}</span>
                        </p>
                    </article>

                    <article className="flex h-full min-h-[300px] flex-col rounded-2xl border border-[#ebe5f5] bg-white p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-2">
                                    <CreditCard className="h-4 w-4 text-violet-600" />
                                    <h2 className="text-sm font-bold text-slate-900">Formas de pagamento</h2>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500">Mix de recebimentos de hoje</p>
                            </div>
                            <PieChart className="h-4 w-4 text-slate-300" />
                        </div>
                        <div className="my-auto py-2">
                            <DonutChart data={paymentChartData} centerValue={formatCompactBRL(safeKpis.todayRevenue)} centerLabel="recebido" />
                        </div>
                        <p className="border-t border-slate-100 pt-3 text-[10px] text-slate-500">Base: pedidos não cancelados</p>
                    </article>

                    <article className="flex h-full min-h-[300px] flex-col rounded-2xl border border-[#ebe5f5] bg-white p-4 shadow-2xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-2">
                                    <ShoppingBag className="h-4 w-4 text-violet-600" />
                                    <h2 className="text-sm font-bold text-slate-900">Mais vendidos</h2>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500">Unidades · últimos 7 dias</p>
                            </div>
                            <span className="rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">Top {topProducts.length}</span>
                        </div>
                        <div className="my-auto space-y-3 py-3">
                            {topProducts.length === 0 ? (
                                <p className="py-8 text-center text-xs text-slate-400">Sem vendas de produtos neste período.</p>
                            ) : topProducts.slice(0, 5).map((product, index) => {
                                const quantity = Number(product.total_qty);

                                return (
                                    <div key={product.product_name}>
                                        <div className="mb-1.5 flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-2">
                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-violet-50 text-[10px] font-bold text-violet-700">{index + 1}</span>
                                                <span className="truncate text-[11px] font-semibold text-slate-700">{product.product_name}</span>
                                            </div>
                                            <span className="shrink-0 text-[11px] font-bold text-slate-800">{quantity} un.</span>
                                        </div>
                                        <div className="ml-7 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                            <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${(quantity / topProductsMaxQuantity) * 100}%` }} />
                                        </div>
                                        <p className="ml-7 mt-1 text-[9px] text-slate-400">{formatBRL(Number(product.total_revenue))} vendidos</p>
                                    </div>
                                );
                            })}
                        </div>
                        <p className="border-t border-slate-100 pt-3 text-[10px] text-slate-500">Ranking por quantidade vendida</p>
                    </article>
                </section>

                <section className="overflow-hidden rounded-2xl border border-[#ebe5f5] bg-white shadow-2xs">
                    <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
                        <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-violet-600" />
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Pedidos recentes</h2>
                                <p className="mt-0.5 text-[10px] text-slate-500">Últimas movimentações da loja</p>
                            </div>
                        </div>
                        <div className="inline-flex self-start rounded-xl border border-violet-100 bg-violet-50/70 p-1 sm:self-auto">
                            {([
                                { id: 'all', label: 'Todos' },
                                { id: 'delivery', label: 'Delivery' },
                                { id: 'pdv', label: 'PDV' },
                            ] as const).map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setChannelFilter(tab.id)}
                                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${channelFilter === tab.id ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-500 hover:text-violet-800'}`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-left">
                            <thead className="bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                <tr>
                                    <th className="px-5 py-3">Pedido</th>
                                    <th className="px-5 py-3">Cliente</th>
                                    <th className="px-5 py-3">Canal</th>
                                    <th className="px-5 py-3">Status</th>
                                    <th className="px-5 py-3">Horário</th>
                                    <th className="px-5 py-3 text-right">Total</th>
                                    <th className="px-5 py-3"><span className="sr-only">Ação</span></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredOrders.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-12 text-center text-xs text-slate-400">Nenhum pedido encontrado para este canal.</td>
                                    </tr>
                                ) : filteredOrders.slice(0, 6).map((order) => {
                                    const badge = getStatusBadge(order.status);
                                    const isDelivery = order.channel === 'delivery';

                                    return (
                                        <tr key={order.id} className="transition hover:bg-violet-50/40">
                                            <td className="whitespace-nowrap px-5 py-3.5 text-xs font-bold text-slate-900">#{order.code}</td>
                                            <td className="max-w-[220px] truncate px-5 py-3.5 text-xs text-slate-600">{order.customer?.name || 'Cliente avulso'}</td>
                                            <td className="whitespace-nowrap px-5 py-3.5">
                                                <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${isDelivery ? 'text-violet-700' : 'text-emerald-700'}`}>
                                                    {isDelivery ? <Truck className="h-3.5 w-3.5" /> : <Store className="h-3.5 w-3.5" />}
                                                    {isDelivery ? 'Delivery' : 'PDV / balcão'}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-3.5">
                                                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${badge.classes}`}>
                                                    <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                                                    {badge.label}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">{formatOrderTime(order.created_at)}</td>
                                            <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs font-bold text-slate-900">{formatBRL(order.total)}</td>
                                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                <Link href={isDelivery ? '/delivery' : '/pdv'} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-violet-700 transition hover:bg-violet-100">
                                                    Abrir <ChevronRight className="h-3 w-3" />
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex justify-end border-t border-slate-100 px-5 py-2.5 text-[10px] text-slate-400">
                        Exibindo {Math.min(filteredOrders.length, 6)} de {filteredOrders.length} pedidos recentes
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}
