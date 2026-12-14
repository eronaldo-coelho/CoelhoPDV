import React, { useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { formatBRL } from '../../lib/format';
import {
    ArrowDownToLine,
    CalendarDays,
    ChevronDown,
    CircleDollarSign,
    CreditCard,
    Package,
    Printer,
    ReceiptText,
    ShoppingBag,
    TrendingUp,
    Users,
} from 'lucide-react';

interface ReportProps {
    filters: { period: number; start: string; end: string };
    summary: { revenue: number; orders: number; averageTicket: number; itemsSold: number };
    salesByDay: { date: string; label: string; revenue: number; orders: number }[];
    channelBreakdown: { channel: string; revenue: number; count: number }[];
    paymentBreakdown: { method: string | null; revenue: number; count: number }[];
    topProducts: { name: string; quantity: number; revenue: number }[];
    topCustomers: { name: string; revenue: number; count: number }[];
    recentOrders: {
        id: number;
        code: string;
        channel: string;
        status: string;
        payment_method: string;
        total: number;
        created_at: string;
        customer_name: string;
    }[];
    module: { type: string; title: string; subtitle: string };
}

const paymentLabels: Record<string, string> = {
    dinheiro: 'Dinheiro', pix: 'Pix', credito: 'Crédito', debito: 'Débito',
    credit_card: 'Crédito', debit_card: 'Débito', mercadopago_point: 'Maquininha',
};

const channelLabels: Record<string, string> = { pdv: 'PDV / balcão', delivery: 'Delivery' };

function SalesChart({ data }: { data: ReportProps['salesByDay'] }) {
    const max = Math.max(...data.map((item) => item.revenue), 1);
    const width = 720;
    const height = 220;
    const left = 42;
    const right = 12;
    const top = 16;
    const bottom = 34;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const points = data.map((item, index) => ({
        ...item,
        x: data.length === 1 ? left + plotWidth / 2 : left + (index / (data.length - 1)) * plotWidth,
        y: top + plotHeight - (item.revenue / max) * plotHeight,
    }));
    const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
    const area = points.length ? `${line} L ${points[points.length - 1].x} ${height - bottom} L ${points[0].x} ${height - bottom} Z` : '';

    return (
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[220px] w-full overflow-visible" role="img" aria-label="Faturamento no período">
            <defs>
                <linearGradient id="reportArea" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#7c3aed" stopOpacity="0.22" />
                    <stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
                </linearGradient>
            </defs>
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
                const y = top + plotHeight * tick;
                return <line key={tick} x1={left} x2={width - right} y1={y} y2={y} stroke="#ede9fe" strokeDasharray="5 7" />;
            })}
            {area && <path d={area} fill="url(#reportArea)" />}
            {line && <path d={line} fill="none" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            {points.map((point, index) => {
                const showLabel = data.length <= 14 || index % Math.ceil(data.length / 7) === 0 || index === data.length - 1;
                return (
                    <g key={point.date}>
                        <circle cx={point.x} cy={point.y} r="4" fill="#fff" stroke="#7c3aed" strokeWidth="2.5">
                            <title>{`${point.label}: ${formatBRL(point.revenue)} · ${point.orders} pedidos`}</title>
                        </circle>
                        {showLabel && <text x={point.x} y={height - 10} textAnchor="middle" className="fill-slate-400 text-[10px]">{point.label}</text>}
                    </g>
                );
            })}
        </svg>
    );
}

function Donut({ data }: { data: { label: string; value: number; count: number; color: string }[] }) {
    const total = data.reduce((sum, item) => sum + item.value, 0);
    const colors = ['#7c3aed', '#10b981', '#f59e0b', '#06b6d4', '#ec4899', '#64748b'];
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (
        <div className="flex items-center gap-5">
            <div className="relative h-36 w-36 shrink-0">
                <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90">
                    <circle cx="56" cy="56" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="13" />
                    {data.map((item, index) => {
                        const length = total ? (item.value / total) * circumference : 0;
                        const segmentOffset = offset;
                        offset += length;
                        return <circle key={item.label} cx="56" cy="56" r={radius} fill="none" stroke={item.color || colors[index]} strokeWidth="13" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-segmentOffset} />;
                    })}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center"><strong className="text-base text-slate-900">{formatBRL(total)}</strong><span className="text-[9px] font-bold uppercase tracking-widest text-slate-400">total</span></div>
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
                {data.map((item, index) => (
                    <div key={item.label} className="grid grid-cols-[10px_1fr_auto] items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color || colors[index] }} />
                        <span className="truncate text-xs font-semibold text-slate-600">{item.label}</span>
                        <span className="text-xs font-black text-slate-900">{total ? Math.round((item.value / total) * 100) : 0}%</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default function ReportsIndex(props: ReportProps) {
    const [exportOpen, setExportOpen] = useState(false);
    const [customStart, setCustomStart] = useState(props.filters.start);
    const [customEnd, setCustomEnd] = useState(props.filters.end);

    const channelData = props.channelBreakdown.map((item, index) => ({
        label: channelLabels[item.channel] || item.channel,
        value: item.revenue,
        count: item.count,
        color: index === 0 ? '#7c3aed' : '#10b981',
    }));
    const paymentColors = ['#7c3aed', '#10b981', '#f59e0b', '#06b6d4', '#ec4899', '#64748b'];
    const paymentData = props.paymentBreakdown.map((item, index) => ({
        label: item.method ? (paymentLabels[item.method.toLowerCase()] || item.method) : 'Não informado',
        value: item.revenue,
        count: item.count,
        color: paymentColors[index % paymentColors.length],
    }));
    const maxProductRevenue = Math.max(...props.topProducts.map((item) => item.revenue), 1);

    const exportUrl = (format: 'sales' | 'products' | 'customers') => {
        const params = new URLSearchParams({ format, start: props.filters.start, end: props.filters.end });
        return `/relatorios/${props.module.type}/exportar.csv?${params.toString()}`;
    };

    const applyPeriod = (period: number) => router.visit(`/relatorios/${props.module.type}?period=${period}`, { preserveScroll: true });
    const applyCustomPeriod = () => {
        if (!customStart || !customEnd) return;
        router.visit(`/relatorios/${props.module.type}?start=${customStart}&end=${customEnd}`, { preserveScroll: true });
    };

    const statusLabel = (status: string) => ({ completed: 'Concluído', delivered: 'Entregue', paid: 'Pago', pending: 'Pendente', preparing: 'Preparando', out_for_delivery: 'Em rota', cancelled: 'Cancelado', canceled: 'Cancelado' } as Record<string, string>)[status] || status;

    const cardLabels: Record<string, [string, string, string, string]> = {
        pdv: ['Faturamento PDV', 'Pedidos no PDV', 'Ticket médio', 'Itens vendidos'],
        caixa: ['Movimentação', 'Pedidos no caixa', 'Ticket médio', 'Itens vendidos'],
        salao: ['Faturamento do salão', 'Comandas', 'Ticket médio', 'Itens vendidos'],
        delivery: ['Faturamento delivery', 'Pedidos entregues', 'Ticket médio', 'Itens vendidos'],
        estoque: ['Faturamento vendido', 'Pedidos com itens', 'Ticket médio', 'Itens vendidos'],
        crm: ['Faturamento identificado', 'Pedidos de clientes', 'Ticket médio', 'Clientes atendidos'],
        cupons: ['Faturamento com cupons', 'Pedidos com cupom', 'Ticket médio', 'Itens vendidos'],
    };

    const cards = useMemo(() => {
        const labels = cardLabels[props.module.type] || ['Faturamento', 'Pedidos', 'Ticket médio', 'Itens vendidos'];
        return [
            { label: labels[0], value: formatBRL(props.summary.revenue), icon: CircleDollarSign, color: 'emerald' },
            { label: labels[1], value: props.summary.orders.toLocaleString('pt-BR'), icon: ShoppingBag, color: 'violet' },
            { label: labels[2], value: formatBRL(props.summary.averageTicket), icon: TrendingUp, color: 'amber' },
            { label: labels[3], value: props.summary.itemsSold.toLocaleString('pt-BR'), icon: Package, color: 'sky' },
        ];
    }, [props.summary, props.module.type]);

    const cardStyles: Record<string, string> = {
        emerald: 'bg-emerald-50 text-emerald-700', violet: 'bg-violet-50 text-violet-700', amber: 'bg-amber-50 text-amber-700', sky: 'bg-sky-50 text-sky-700',
    };

    return (
        <AppLayout>
            <Head title={props.module.title} />
            <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-1 py-2 sm:px-2 print:px-0">
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-white p-3 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div className="flex flex-wrap items-center gap-2">
                        {[7, 30, 90, 365].map((period) => (
                            <button key={period} type="button" onClick={() => applyPeriod(period)} className={`rounded-xl px-3 py-2 text-xs font-bold transition ${props.filters.period === period ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}>
                                {period === 7 ? '7 dias' : period === 30 ? '30 dias' : period === 90 ? '90 dias' : '1 ano'}
                            </button>
                        ))}
                        <div className="ml-1 flex items-center gap-2 border-l border-slate-200 pl-3">
                            <CalendarDays className="h-4 w-4 text-slate-400" />
                            <input type="date" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs text-slate-700 outline-none focus:border-violet-400" />
                            <span className="text-xs text-slate-400">até</span>
                            <input type="date" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 text-xs text-slate-700 outline-none focus:border-violet-400" />
                            <button type="button" onClick={applyCustomPeriod} className="h-9 rounded-lg bg-violet-50 px-3 text-xs font-bold text-violet-700 hover:bg-violet-100">Aplicar</button>
                        </div>
                    </div>
                    <div className="relative flex items-center gap-2">
                        <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-600 hover:bg-slate-50"><Printer className="h-4 w-4" /> Impressão</button>
                        <button type="button" onClick={() => setExportOpen((value) => !value)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white shadow-[0_8px_20px_rgba(124,58,237,.22)] hover:bg-violet-700"><ArrowDownToLine className="h-4 w-4" /> Exportar <ChevronDown className="h-3.5 w-3.5" /></button>
                        {exportOpen && (
                            <div className="absolute right-0 top-12 z-30 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                                <a href={exportUrl('sales')} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><ReceiptText className="h-4 w-4 text-violet-500" /> Vendas detalhadas</a>
                                <a href={exportUrl('products')} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Package className="h-4 w-4 text-emerald-500" /> Produtos vendidos</a>
                                <a href={exportUrl('customers')} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Users className="h-4 w-4 text-sky-500" /> Clientes</a>
                            </div>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {cards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <div key={card.label} className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                                <div className="flex items-start justify-between gap-3">
                                    <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{card.label}</p><p className="mt-2 text-xl font-black tracking-tight text-slate-950 sm:text-2xl">{card.value}</p></div>
                                    <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${cardStyles[card.color]}`}><Icon className="h-4 w-4" /></div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.75fr)]">
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                        <div className="mb-2 flex items-end justify-between"><div><p className="text-sm font-black text-slate-900">Curva de faturamento</p><p className="mt-1 text-[11px] text-slate-400">Receita líquida por dia no período selecionado</p></div><span className="rounded-lg bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700">{props.filters.start} — {props.filters.end}</span></div>
                        <SalesChart data={props.salesByDay} />
                    </section>

                    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                        <p className="text-sm font-black text-slate-900">Canais de venda</p><p className="mt-1 text-[11px] text-slate-400">Participação no faturamento</p>
                        <div className="mt-4"><Donut data={channelData} /></div>
                    </section>
                </div>

                <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[.85fr_1.15fr]">
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                        <p className="text-sm font-black text-slate-900">Meios de pagamento</p>
                        <p className="mt-1 text-[11px] text-slate-400">Distribuição por valor recebido</p>
                        <div className="mt-4"><Donut data={paymentData} /></div>
                    </section>

                    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                        <div className="flex items-center justify-between"><div><p className="text-sm font-black text-slate-900">Produtos que mais faturaram</p><p className="mt-1 text-[11px] text-slate-400">Ranking por receita no período</p></div><Package className="h-4 w-4 text-slate-300" /></div>
                        <div className="mt-5 space-y-3">
                            {props.topProducts.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Nenhuma venda encontrada no período.</p>}
                            {props.topProducts.slice(0, 6).map((product, index) => (
                                <div key={product.name}>
                                    <div className="mb-1.5 flex items-center gap-2"><span className="w-5 text-[10px] font-black text-slate-300">{String(index + 1).padStart(2, '0')}</span><span className="min-w-0 flex-1 truncate text-xs font-bold text-slate-700">{product.name}</span><span className="text-xs font-black text-slate-900">{formatBRL(product.revenue)}</span></div>
                                    <div className="ml-7 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-violet-300" style={{ width: `${Math.max((product.revenue / maxProductRevenue) * 100, 3)}%` }} /></div>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>

                <div className="grid gap-4 xl:grid-cols-[.72fr_1.28fr]">
                    <section className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                        <div className="flex items-center justify-between"><div><p className="text-sm font-black text-slate-900">Clientes em destaque</p><p className="mt-1 text-[11px] text-slate-400">Maior faturamento no período</p></div><Users className="h-4 w-4 text-slate-300" /></div>
                        <div className="mt-4 divide-y divide-slate-100">
                            {props.topCustomers.length === 0 && <p className="py-8 text-center text-xs text-slate-400">Nenhum cliente identificado no período.</p>}
                            {props.topCustomers.slice(0, 5).map((customer, index) => (
                                <div key={`${customer.name}-${index}`} className="flex items-center gap-3 py-3">
                                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-900 text-[10px] font-black text-white">{index + 1}</div>
                                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{customer.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{customer.count} {customer.count === 1 ? 'pedido' : 'pedidos'}</p></div>
                                    <span className="text-xs font-black text-slate-900">{formatBRL(customer.revenue)}</span>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><div><p className="text-sm font-black text-slate-900">Últimos registros</p><p className="mt-1 text-[11px] text-slate-400">Pedidos mais recentes do período</p></div><ReceiptText className="h-4 w-4 text-slate-300" /></div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead><tr className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400"><th className="px-4 py-3">Pedido</th><th className="px-3 py-3">Cliente</th><th className="px-3 py-3">Canal</th><th className="px-3 py-3">Pagamento</th><th className="px-4 py-3 text-right">Total</th></tr></thead>
                                <tbody className="divide-y divide-slate-100">
                                    {props.recentOrders.map((order) => (
                                        <tr key={order.id} className="text-xs"><td className="px-4 py-3"><span className="font-black text-slate-900">#{order.code}</span><p className="mt-0.5 text-[9px] text-slate-400">{new Date(order.created_at).toLocaleDateString('pt-BR')} · {new Date(order.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</p></td><td className="max-w-36 truncate px-3 py-3 font-semibold text-slate-700">{order.customer_name}</td><td className="px-3 py-3 text-slate-500">{channelLabels[order.channel] || order.channel}</td><td className="px-3 py-3 text-slate-500">{order.payment_method ? (paymentLabels[order.payment_method.toLowerCase()] || order.payment_method) : '—'}</td><td className="px-4 py-3 text-right font-black text-slate-900">{formatBRL(order.total)}</td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}
