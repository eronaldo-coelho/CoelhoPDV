import React, { useEffect, useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import AppLayout from '@/components/AppLayout';
import { Check, CheckCircle2, Clock3, HandCoins, RefreshCw, Search, Users, X } from 'lucide-react';

interface TicketItem {
    id: number;
    product_name: string;
    quantity: number;
    complements?: { name: string; group_name?: string }[] | null;
    notes?: string | null;
}

interface Ticket {
    id: number;
    sequence: number;
    status: 'ready' | 'served' | string;
    notes?: string | null;
    submitted_at: string;
    ready_at?: string | null;
    served_at?: string | null;
    table_session: {
        id: number;
        party_size?: number | null;
        waiter?: { name: string } | null;
        restaurant_table: { name: string };
    };
    items: TicketItem[];
}

interface Props {
    tickets: Ticket[];
    tipsToday: number;
    isAdmin: boolean;
    waiters: { id: number; name: string; tips: number }[];
    tables: { id: number; name: string }[];
    filters: { date: string | null; waiter_id: number | null; table_id: number | null };
}

type TicketTab = 'ready' | 'served';

export default function Index({ tickets, tipsToday, isAdmin, waiters, tables, filters }: Props) {
    const [activeTab, setActiveTab] = useState<TicketTab>('ready');
    const [search, setSearch] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [busyTicketId, setBusyTicketId] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const reduceMotion = useReducedMotion();

    useEffect(() => {
        const clock = window.setInterval(() => setNow(Date.now()), 30000);
        const refresh = window.setInterval(() => router.reload({ only: ['tickets', 'tipsToday', 'waiters', 'filters'] }), 8000);

        return () => {
            window.clearInterval(clock);
            window.clearInterval(refresh);
        };
    }, []);

    const visibleTickets = useMemo(() => {
        const query = search.trim().toLocaleLowerCase('pt-BR');

        return tickets.filter((ticket) => {
            if (ticket.status !== activeTab) return false;
            if (!query) return true;

            return [
                ticket.table_session.restaurant_table.name,
                String(ticket.id),
                String(ticket.sequence),
                ticket.items.map((item) => item.product_name).join(' '),
            ].some((value) => value.toLocaleLowerCase('pt-BR').includes(query));
        });
    }, [activeTab, search, tickets]);

    const readyCount = tickets.filter((ticket) => ticket.status === 'ready').length;
    const servedCount = tickets.filter((ticket) => ticket.status === 'served').length;

    const refreshTickets = () => {
        setRefreshing(true);
        router.reload({ only: ['tickets', 'tipsToday', 'waiters'], onFinish: () => setRefreshing(false) });
    };

    const updateAdminFilter = (key: 'date' | 'waiter_id' | 'table_id', value: string) => {
        const nextFilters = {
            date: filters.date ?? '',
            waiter_id: filters.waiter_id?.toString() ?? '',
            table_id: filters.table_id?.toString() ?? '',
            [key]: value,
        };
        const query = Object.fromEntries(Object.entries(nextFilters).filter(([, filterValue]) => filterValue !== ''));

        router.get('/garcom', query, {
            only: ['tickets', 'filters', 'tipsToday', 'waiters', 'tables'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const markAsDelivered = (ticket: Ticket) => {
        if (busyTicketId !== null) return;

        setBusyTicketId(ticket.id);
        router.patch(`/garcom/tickets/${ticket.id}/entregar`, {}, {
            preserveScroll: true,
            onFinish: () => setBusyTicketId(null),
        });
    };

    const elapsedMinutes = (ticket: Ticket) => {
        const reference = ticket.ready_at ?? ticket.submitted_at;
        return Math.max(0, Math.floor((now - new Date(reference).getTime()) / 60000));
    };

    const formattedTips = new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(tipsToday || 0);

    return (
        <AppLayout title="Garçom">
            <Head title="Pedidos para Entregar" />

            <div className="flex min-h-0 flex-1 flex-col bg-slate-50/80 px-4 pb-3 pt-3 sm:px-6 lg:px-8">
                <div className="mx-auto flex min-h-0 w-full max-w-[1500px] flex-1 flex-col">
                    <header className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/70">
                                <HandCoins aria-hidden="true" className="size-3.5" />
                                {isAdmin ? 'Gorjetas da equipe' : 'Gorjetas hoje'} {formattedTips}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Buscar mesa ou item"
                                    aria-label="Buscar mesa ou produto"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        aria-label="Limpar busca"
                                        className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                    >
                                        <X aria-hidden="true" className="size-3.5" />
                                    </button>
                                )}
                            </label>
                            <button
                                type="button"
                                onClick={refreshTickets}
                                disabled={refreshing}
                                aria-label="Atualizar pedidos"
                                title="Atualizar pedidos"
                                className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-60"
                            >
                                <RefreshCw aria-hidden="true" className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />
                            </button>
                        </div>
                    </header>

                    {isAdmin && (
                        <div className="mb-4 space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                            <div className="grid gap-2 sm:grid-cols-3">
                                <label className="grid gap-1 text-[11px] font-semibold text-slate-500">
                                    Data
                                    <input
                                        type="date"
                                        value={filters.date ?? ''}
                                        onChange={(event) => updateAdminFilter('date', event.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                                    />
                                </label>
                                <label className="grid gap-1 text-[11px] font-semibold text-slate-500">
                                    Garçom
                                    <select
                                        value={filters.waiter_id ?? ''}
                                        onChange={(event) => updateAdminFilter('waiter_id', event.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                                    >
                                        <option value="">Todos os garçons</option>
                                        {waiters.map((waiter) => <option key={waiter.id} value={waiter.id}>{waiter.name}</option>)}
                                    </select>
                                </label>
                                <label className="grid gap-1 text-[11px] font-semibold text-slate-500">
                                    Mesa
                                    <select
                                        value={filters.table_id ?? ''}
                                        onChange={(event) => updateAdminFilter('table_id', event.target.value)}
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-medium text-slate-800 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
                                    >
                                        <option value="">Todas as mesas</option>
                                        {tables.map((table) => <option key={table.id} value={table.id}>{table.name}</option>)}
                                    </select>
                                </label>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                                <span className="mr-1 text-[11px] font-bold text-slate-500">Gorjetas por garçom</span>
                                {waiters.map((waiter) => (
                                    <span key={waiter.id} className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200/70">
                                        <span>{waiter.name}</span>
                                        <span className="font-extrabold tabular-nums">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(waiter.tips)}</span>
                                    </span>
                                ))}
                                {waiters.length === 0 && <span className="text-[11px] text-slate-400">Nenhum garçom encontrado.</span>}
                            </div>
                        </div>
                    )}

                    <section className="flex min-h-0 flex-1 flex-col" aria-label="Pedidos do garçom">
                        <div className="mb-3 flex shrink-0 items-center justify-between gap-3 border-b border-slate-200">
                            <div className="flex items-center gap-1">
                                {([
                                    ['ready', 'Prontos', readyCount],
                                    ['served', 'Entregues', servedCount],
                                ] as const).map(([tab, label, count]) => (
                                    <button
                                        key={tab}
                                        type="button"
                                        onClick={() => setActiveTab(tab)}
                                        aria-pressed={activeTab === tab}
                                        className={`relative inline-flex items-center gap-2 px-3 py-3 text-sm font-bold transition-colors ${activeTab === tab ? 'text-violet-700' : 'text-slate-500 hover:text-slate-800'}`}
                                    >
                                        {label}
                                        <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${activeTab === tab ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-500'}`}>
                                            {count}
                                        </span>
                                        {activeTab === tab && <motion.span layoutId="waiter-tab-indicator" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-violet-600" transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }} />}
                                    </button>
                                ))}
                            </div>
                            {search && <span className="truncate text-xs text-slate-400">Busca: {search}</span>}
                        </div>

                        {visibleTickets.length === 0 ? (
                            <motion.div
                                key={`${activeTab}-empty`}
                                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 py-6 text-center shadow-sm"
                            >
                                <div className="mx-auto grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500">
                                    {activeTab === 'ready' ? <Check aria-hidden="true" className="size-5" /> : <CheckCircle2 aria-hidden="true" className="size-5" />}
                                </div>
                                <h2 className="mt-3 text-sm font-bold text-slate-800">
                                    {search ? 'Nenhum pedido encontrado' : activeTab === 'ready' ? 'Nenhum pedido pronto' : 'Nenhuma entrega recente'}
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    {search ? 'Tente buscar por outra mesa ou produto.' : activeTab === 'ready' ? 'Quando a cozinha liberar um pedido, ele aparecerá aqui.' : 'Os pedidos entregues recentemente aparecerão aqui.'}
                                </p>
                            </motion.div>
                        ) : (
                            <motion.div layout className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                                <AnimatePresence mode="popLayout">
                                    {visibleTickets.map((ticket) => {
                                        const isServed = ticket.status === 'served';
                                        const elapsed = elapsedMinutes(ticket);

                                        return (
                                            <motion.article
                                                key={ticket.id}
                                                layout
                                                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                                                transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
                                                className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${isServed ? 'border-slate-200' : 'border-emerald-200/90'}`}
                                            >
                                                <div className={`flex items-center justify-between gap-3 border-b px-3.5 py-3 ${isServed ? 'border-slate-100' : 'border-emerald-100 bg-emerald-50/60'}`}>
                                                    <div className="min-w-0">
                                                        <div className="flex min-w-0 items-center gap-2">
                                                            <h2 className="truncate text-base font-extrabold text-slate-900">{ticket.table_session.restaurant_table.name}</h2>
                                                            <span className="shrink-0 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">#{ticket.sequence}</span>
                                                        </div>
                                                        <div className="mt-1 flex items-center gap-2.5 text-[11px] text-slate-500">
                                                            <span className="inline-flex items-center gap-1"><Clock3 aria-hidden="true" className="size-3" />{isServed ? 'Entregue' : `${elapsed} min`}</span>
                                                            {ticket.table_session.party_size ? <span className="inline-flex items-center gap-1"><Users aria-hidden="true" className="size-3" />{ticket.table_session.party_size}</span> : null}
                                                            {isAdmin && ticket.table_session.waiter?.name ? <span className="truncate">{ticket.table_session.waiter.name}</span> : null}
                                                        </div>
                                                    </div>
                                                    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-extrabold ${isServed ? 'bg-slate-100 text-slate-600' : 'bg-emerald-600 text-white'}`}>
                                                        {isServed ? 'Entregue' : 'Pronto'}
                                                    </span>
                                                </div>

                                                <div className="space-y-2.5 px-3.5 py-3">
                                                    {ticket.items.map((item) => (
                                                        <div key={item.id} className="flex gap-2.5">
                                                            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-violet-50 text-[11px] font-extrabold tabular-nums text-violet-800">{item.quantity}×</span>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-sm font-bold leading-5 text-slate-800">{item.product_name}</p>
                                                                {item.complements?.map((complement, index) => (
                                                                    <p key={`${item.id}-${index}`} className="mt-0.5 text-[11px] leading-4 text-slate-500">+ {complement.group_name ? `${complement.group_name}: ` : ''}{complement.name}</p>
                                                                ))}
                                                                {item.notes && <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] leading-4 text-amber-800">{item.notes}</p>}
                                                            </div>
                                                        </div>
                                                    ))}
                                                    {ticket.notes && <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] leading-4 text-amber-800">{ticket.notes}</p>}
                                                </div>

                                                <div className="flex justify-end border-t border-slate-100 px-3.5 py-2.5">
                                                    {isServed ? (
                                                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-emerald-700"><CheckCircle2 aria-hidden="true" className="size-4" />Entregue</span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={busyTicketId !== null}
                                                            onClick={() => markAsDelivered(ticket)}
                                                            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 active:scale-[0.98] disabled:cursor-wait disabled:opacity-60"
                                                        >
                                                            <Check aria-hidden="true" className="size-3.5" />
                                                            {busyTicketId === ticket.id ? 'Salvando' : 'Marcar entregue'}
                                                        </button>
                                                    )}
                                                </div>
                                            </motion.article>
                                        );
                                    })}
                                </AnimatePresence>
                            </motion.div>
                        )}
                    </section>
                </div>
            </div>
        </AppLayout>
    );
}
