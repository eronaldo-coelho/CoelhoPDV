import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { CalendarDays, FileText, Printer, Search, ShoppingBag } from 'lucide-react';
import AppLayout from '../../components/AppLayout';
import OrderPrintModal, { type PrintableOrder } from '../../components/OrderPrintModal';

interface Sale extends PrintableOrder {
    id: number;
    code: string;
    status: string;
    channel: string;
    payment_method: string;
    amount_paid: number;
    created_at: string;
    can_cancel: boolean;
    customer?: { name: string; phone?: string | null } | null;
    user?: { name: string } | null;
    driver?: { name: string } | null;
    items: NonNullable<PrintableOrder['items']>;
}

interface Paginator<T> {
    data: T[];
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface Props {
    orders: Paginator<Sale>;
    filters: { q?: string; status?: string; channel?: string; from?: string; to?: string };
}

const inputClass = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const statusLabel: Record<string, string> = { pending: 'Pendente', completed: 'Concluída', preparing: 'Preparando', ready_for_delivery: 'Pronta', out_for_delivery: 'Saiu para entrega', delivered: 'Entregue', cancelled: 'Cancelada' };
const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));

export default function SalesIndex({ orders, filters }: Props) {
    const [printOrder, setPrintOrder] = useState<Sale | null>(null);

    return (
        <AppLayout title="Vendas / Histórico">
            <Head title="Vendas / Histórico - CoelhoPDV" />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
                <form method="get" action="/vendas" className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900">
                    <label className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={filters.q} placeholder="Código, cliente ou telefone" className={`${inputClass} w-full pl-9`} /></label>
                    <select name="status" defaultValue={filters.status ?? ''} className={inputClass}><option value="">Todos os status</option>{Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                    <select name="channel" defaultValue={filters.channel ?? ''} className={inputClass}><option value="">Todos os canais</option><option value="pdv">PDV</option><option value="delivery">Delivery</option><option value="salao">Salão</option></select>
                    <label className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Data inicial" type="date" name="from" defaultValue={filters.from} className={`${inputClass} w-full pl-9`} /></label>
                    <label className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Data final" type="date" name="to" defaultValue={filters.to} className={`${inputClass} w-full pl-9`} /></label>
                    <div className="flex gap-2 lg:col-span-6"><button className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-700">Filtrar vendas</button><Link href="/vendas" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Limpar</Link></div>
                </form>

                <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-1">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800"><h2 className="font-bold text-slate-900 dark:text-white">Vendas encontradas</h2><span className="text-xs text-slate-500">Página {orders.current_page} de {orders.last_page}</span></div>
                    <div className="overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-auto">
                        <table className="w-full min-w-[860px] text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60"><tr><th className="px-5 py-3">Venda</th><th className="px-5 py-3">Cliente / Canal</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Total</th><th className="px-5 py-3">Data</th><th className="px-5 py-3 text-right">Ações</th></tr></thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {orders.data.map((order) => <tr key={order.id} className="align-middle hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                    <td className="px-5 py-4"><p className="font-bold text-slate-900 dark:text-white">{order.code}</p><p className="mt-0.5 text-xs text-slate-500">{order.items?.length ?? 0} item(ns)</p></td>
                                    <td className="px-5 py-4"><p className="font-medium text-slate-800 dark:text-slate-200">{order.customer?.name ?? 'Cliente avulso'}</p><p className="mt-0.5 text-xs capitalize text-slate-500">{order.channel} · {order.payment_method}</p></td>
                                    <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${order.status === 'cancelled' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : order.status === 'pending' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>{statusLabel[order.status] ?? order.status}</span></td>
                                    <td className="px-5 py-4 font-bold tabular-nums text-slate-900 dark:text-white">{money(order.total)}</td>
                                    <td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-400">{dateTime(order.created_at)}</td>
                                    <td className="px-5 py-4"><div className="flex justify-end gap-2"><button onClick={() => setPrintOrder(order)} title="Reimprimir comprovante" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"><Printer className="h-4 w-4" /></button><a href={`/orders/${order.id}/pdf`} target="_blank" rel="noreferrer" title="Abrir comprovante PDF" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"><FileText className="h-4 w-4" /></a>{order.can_cancel && <button onClick={() => { if (window.confirm(`Cancelar ${order.code}? Esta ação não processa reembolso.`)) router.post(`/vendas/${order.id}/cancelar`); }} title="Cancelar pedido não pago" className="rounded-lg border border-rose-200 px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300">Cancelar</button>}</div></td>
                                </tr>)}
                                {orders.data.length === 0 && <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">Nenhuma venda encontrada para os filtros informados.</td></tr>}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 dark:border-slate-800"><span className="text-xs text-slate-500">Ações de cancelamento são validadas novamente no servidor.</span><div className="flex gap-2">{orders.prev_page_url && <Link href={orders.prev_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Anterior</Link>}{orders.next_page_url && <Link href={orders.next_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Próxima</Link>}</div></div>
                </section>
            </div>
            <OrderPrintModal open={!!printOrder} onClose={() => setPrintOrder(null)} order={printOrder ? { ...printOrder, paid_amount: printOrder.amount_paid } : null} title="Reimprimir venda" closeLabel="Fechar" />
        </AppLayout>
    );
}
