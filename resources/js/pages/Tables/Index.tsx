import React, { useEffect, useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import AppLayout from '@/components/AppLayout';
import Modal from '@/components/Modal';
import OrderPrintModal, { type PrintableOrder } from '@/components/OrderPrintModal';
import {
    AlertTriangle,
    Armchair,
    Check,
    CirclePlus,
    Clock,
    CreditCard,
    DollarSign,
    Loader2,
    Pencil,
    Play,
    Search,
    Trash2,
    Users,
    Wallet,
    X,
} from 'lucide-react';

interface TableItem {
    id: number;
    name: string;
    seats: number;
    status: string;
}

interface SessionItem {
    id: number;
    restaurant_table_id: number;
    party_size: number;
    status: string;
    opened_at: string | null;
    waiter?: { name: string } | null;
    opened_by?: { name: string } | null;
    tickets?: { items?: { total_price?: number }[] }[];
    total?: number;
}

interface Props {
    tables: TableItem[];
    sessions: SessionItem[];
    waiters: { id: number; name: string }[];
}

const BADGE_CONF: Record<string, { bg: string; text: string; borderTop: string; label: string }> = {
    open: {
        bg: 'bg-amber-100',
        text: 'text-amber-800',
        borderTop: 'border-t-amber-500',
        label: 'Em atendimento',
    },
    settling: {
        bg: 'bg-rose-100',
        text: 'text-rose-800',
        borderTop: 'border-t-rose-500',
        label: 'Fechando conta',
    },
    closed: {
        bg: 'bg-emerald-100',
        text: 'text-emerald-800',
        borderTop: 'border-t-emerald-500',
        label: 'Fechada',
    },
    cancelled: {
        bg: 'bg-slate-100',
        text: 'text-slate-700',
        borderTop: 'border-t-slate-400',
        label: 'Cancelada',
    },
};

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function Index({ tables, sessions, waiters }: Props) {
    const { flash } = usePage<{ flash?: { lastOrder?: PrintableOrder } }>().props;

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'free' | 'occupied'>('all');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<TableItem | null>(null);
    const [tableName, setTableName] = useState('');
    const [seats, setSeats] = useState(4);
    const [opening, setOpening] = useState<TableItem | null>(null);
    const [partySize, setPartySize] = useState(2);
    const [waiterAssignment, setWaiterAssignment] = useState<number | 'opener' | 'unassigned'>('opener');
    const [deleting, setDeleting] = useState<number | null>(null);
    const [tableToDelete, setTableToDelete] = useState<TableItem | null>(null);
    const [blockedDelete, setBlockedDelete] = useState<{
        table: TableItem;
        session?: SessionItem;
        message: string;
    } | null>(null);
    const [completedOrder, setCompletedOrder] = useState<PrintableOrder | null>(null);

    useEffect(() => {
        if (flash?.lastOrder) {
            setCompletedOrder(flash.lastOrder);
        }
    }, [flash?.lastOrder]);

    useEffect(() => {
        const interval = window.setInterval(() => {
            router.reload({ only: ['tables', 'sessions'] });
        }, 8000);
        return () => window.clearInterval(interval);
    }, []);

    const activeSession = (tableId: number) =>
        sessions.find((session) => session.restaurant_table_id === tableId);

    const sessionTotal = (session: SessionItem) =>
        (session.tickets ?? []).reduce(
            (sum, t) => sum + (t.items ?? []).reduce((s, i) => s + (Number(i.total_price) || 0), 0),
            0
        );

    const startCreate = () => {
        setEditing(null);
        setTableName('');
        setSeats(4);
        setFormOpen(true);
    };

    const startEdit = (table: TableItem) => {
        setEditing(table);
        setTableName(table.name);
        setSeats(table.seats);
        setFormOpen(true);
    };

    const saveTable = (event: React.FormEvent) => {
        event.preventDefault();
        const options = { onSuccess: () => setFormOpen(false) };
        if (editing) {
            router.put(`/mesas/${editing.id}`, { name: tableName, seats, status: editing.status }, options);
        } else {
            router.post('/mesas', { name: tableName, seats }, options);
        }
    };

    const deleteTable = (table: TableItem) => {
        const session = activeSession(table.id);
        if (session) {
            setBlockedDelete({
                table,
                session,
                message: 'Não é possível excluir uma mesa ocupada. Feche ou finalize a comanda antes de remover esta mesa.',
            });
            return;
        }
        setTableToDelete(table);
    };

    const confirmDeleteTable = () => {
        if (!tableToDelete) return;
        const target = tableToDelete;
        setDeleting(target.id);
        router.delete(`/mesas/${target.id}`, {
            preserveScroll: true,
            onSuccess: (page) => {
                const flashError = (page.props as { flash?: { error?: string } }).flash?.error;
                setTableToDelete(null);
                if (flashError) {
                    setBlockedDelete({
                        table: target,
                        session: activeSession(target.id),
                        message: flashError,
                    });
                }
            },
            onError: () => {
                setTableToDelete(null);
                setBlockedDelete({
                    table: target,
                    session: activeSession(target.id),
                    message: 'Não foi possível excluir esta mesa no momento. Verifique se ela não está ocupada e tente novamente.',
                });
            },
            onFinish: () => setDeleting(null),
        });
    };

    const freeTables = tables.filter((t) => !sessions.some((s) => s.restaurant_table_id === t.id)).length;
    const busyTables = sessions.length;
    const totalReceita = sessions.reduce((sum, s) => sum + sessionTotal(s), 0);

    const filteredTables = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return tables.filter((table) => {
            const session = sessions.find((s) => s.restaurant_table_id === table.id);
            const isOccupied = !!session;

            if (statusFilter === 'free' && isOccupied) return false;
            if (statusFilter === 'occupied' && !isOccupied) return false;

            if (!q) return true;
            const waiter = (session?.waiter?.name ?? session?.opened_by?.name ?? '').toLowerCase();
            return (
                table.name.toLowerCase().includes(q) ||
                waiter.includes(q) ||
                (session && String(session.id).includes(q))
            );
        });
    }, [tables, sessions, searchQuery, statusFilter]);

    const openedAtLabel = (session: SessionItem) => {
        if (!session.opened_at) return '';
        const diff = Date.now() - new Date(session.opened_at).getTime();
        const minutes = Math.max(0, Math.floor(diff / 60000));
        if (minutes < 1) return 'Agora';
        if (minutes < 60) return `Há ${minutes} min`;
        const hours = Math.floor(minutes / 60);
        return `Há ${hours}h ${minutes % 60}m`;
    };

    return (
        <AppLayout title="Mesas & Comandas">
            <Head title="Mesas & Comandas" />

            <div className="flex min-h-0 flex-1 flex-col bg-slate-50/70 pb-10">
                {/* Top Header */}
                <div className="bg-white border-b border-slate-200/80 sticky top-0 z-20">
                    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4">
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex flex-1 flex-wrap items-center gap-2.5">
                                <div className="relative min-w-[220px] flex-1">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Buscar mesa, garçom..."
                                        className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 transition"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                                    {(
                                        [
                                            { id: 'all', label: 'Todas' },
                                            { id: 'free', label: 'Livres' },
                                            { id: 'occupied', label: 'Ocupadas' },
                                        ] as const
                                    ).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setStatusFilter(tab.id)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                                statusFilter === tab.id
                                                    ? 'bg-white text-slate-900 shadow-xs'
                                                    : 'text-slate-500 hover:text-slate-700'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    onClick={startCreate}
                                    style={{ backgroundColor: 'var(--brand-primary)' }}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer"
                                >
                                    <CirclePlus className="w-4 h-4" />
                                    Nova Mesa
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Conteúdo */}
                <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-6 px-4 pt-6 sm:px-6">
                    {/* KPIs */}
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Total de Mesas
                                </p>
                                <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                                    {tables.length}
                                </p>
                            </div>
                            <div className="rounded-xl bg-slate-100 p-2.5 text-slate-600">
                                <Armchair className="w-5 h-5" />
                            </div>
                        </div>

                        <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                                    Em Atendimento
                                </p>
                                <p className="mt-0.5 text-2xl font-extrabold text-amber-700 tabular-nums">
                                    {busyTables}
                                </p>
                            </div>
                            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                                <Clock className="w-5 h-5" />
                            </div>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                                    Mesas Livres
                                </p>
                                <p className="mt-0.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
                                    {freeTables}
                                </p>
                            </div>
                            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                                <Play className="w-5 h-5" />
                            </div>
                        </div>

                        <div className="rounded-2xl border border-purple-200/80 bg-white p-4 shadow-xs flex items-center justify-between">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
                                    Consumo em Aberto
                                </p>
                                <p className="mt-0.5 text-2xl font-extrabold text-slate-900 tabular-nums">
                                    {formatBRL(totalReceita)}
                                </p>
                            </div>
                            <div className="rounded-xl bg-purple-50 p-2.5 text-purple-600">
                                <DollarSign className="w-5 h-5" />
                            </div>
                        </div>
                    </div>

                    {/* Grid de Mesas */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs xl:min-h-[calc(100vh-22rem)] xl:p-4">
                        {filteredTables.length === 0 ? (
                            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                                    <Armchair className="w-6 h-6" />
                                </div>
                                <h3 className="mt-3 text-sm font-bold text-slate-900">
                                    {tables.length === 0 ? 'Nenhuma mesa cadastrada' : 'Nenhuma mesa encontrada'}
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    {tables.length === 0
                                        ? 'Cadastre as mesas do seu salão para iniciar o atendimento.'
                                        : 'Ajuste os filtros ou a busca para visualizar outras mesas.'}
                                </p>
                                {tables.length === 0 && (
                                    <button
                                        type="button"
                                        onClick={startCreate}
                                        style={{ backgroundColor: 'var(--brand-primary)' }}
                                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-xs cursor-pointer"
                                    >
                                        <CirclePlus className="w-4 h-4" />
                                        Cadastrar Mesa
                                    </button>
                                )}
                            </div>
                        ) : (
                            <motion.div layout className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                <AnimatePresence mode="popLayout">
                                    {filteredTables.map((table) => {
                                    const session = activeSession(table.id);
                                    const isOccupied = !!session;
                                    const total = session ? sessionTotal(session) : 0;
                                    const conf = session
                                        ? BADGE_CONF[session.status] ?? BADGE_CONF.open
                                        : {
                                              bg: 'bg-emerald-100',
                                              text: 'text-emerald-800',
                                              borderTop: 'border-t-emerald-500',
                                              label: 'Livre',
                                          };

                                    return (
                                        <motion.article
                                            key={table.id}
                                            layout
                                            initial={{ opacity: 0, y: 12, scale: 0.97 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            whileHover={{ y: -3 }}
                                            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                                            className={`group rounded-2xl border border-slate-200/90 border-t-4 ${conf.borderTop} bg-white p-4 shadow-xs transition-shadow hover:shadow-md flex flex-col justify-between`}
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div
                                                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                                                                isOccupied
                                                                    ? 'bg-amber-50 text-amber-600'
                                                                    : 'bg-emerald-50 text-emerald-600'
                                                            }`}
                                                        >
                                                            <Armchair className="w-5 h-5" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <h3 className="truncate text-base font-bold text-slate-900">
                                                                {table.name}
                                                            </h3>
                                                            <p className="flex items-center gap-1 text-xs text-slate-500">
                                                                <Users className="w-3.5 h-3.5" />
                                                                {table.seats} lugares
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-1">
                                                        <span
                                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${conf.bg} ${conf.text}`}
                                                        >
                                                            {conf.label}
                                                        </span>
                                                    </div>
                                                </div>

                                                {isOccupied && session ? (
                                                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3 space-y-2">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="flex items-center gap-1 font-bold text-slate-700">
                                                                <Wallet className="w-3.5 h-3.5 text-purple-600" />
                                                                Comanda #{session.id}
                                                            </span>
                                                            <span className="font-semibold text-slate-500">
                                                                {openedAtLabel(session)}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between text-xs text-slate-600">
                                                            <span>{session.party_size} pessoa(s)</span>
                                                            <span>{session.waiter?.name ?? session.opened_by?.name ?? 'Sem garçom'}</span>
                                                        </div>
                                                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                                                            <span className="text-xs font-semibold text-slate-600">
                                                                Subtotal
                                                            </span>
                                                            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                                                                {formatBRL(total)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/40 px-3 py-4 text-center text-xs text-slate-400">
                                                        Disponível para atendimento
                                                    </div>
                                                )}
                                            </div>

                                            <div className="mt-4 flex items-center gap-2">
                                                {isOccupied && session ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => router.visit(`/mesas/sessoes/${session.id}`)}
                                                        style={{ backgroundColor: 'var(--brand-primary)' }}
                                                        className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95 active:scale-[0.98]"
                                                    >
                                                        <CreditCard className="w-4 h-4" />
                                                        Acessar Comanda
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={table.status !== 'active'}
                                                        onClick={() => {
                                                            setOpening(table);
                                                            setPartySize(2);
                                                            setWaiterAssignment('opener');
                                                        }}
                                                        className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-40"
                                                    >
                                                        <Play className="w-3.5 h-3.5" />
                                                        Abrir Comanda
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(table)}
                                                    title="Editar mesa"
                                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                                                >
                                                    <Pencil className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => deleteTable(table)}
                                                    disabled={deleting === table.id}
                                                    title="Excluir mesa"
                                                    className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                                                >
                                                    {deleting === table.id ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : (
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    )}
                                                </button>
                                            </div>
                                        </motion.article>
                                    );
                                    })}
                                </AnimatePresence>
                            </motion.div>
                        )}
                    </div>
                </div>
            </div>

            {/* Modal Criar / Editar Mesa */}
            <Modal
                open={formOpen}
                onClose={() => setFormOpen(false)}
                title={editing ? 'Editar Mesa' : 'Nova Mesa'}
                subtitle="Defina a identificação e a capacidade de lugares"
                maxWidth="md"
            >
                <form onSubmit={saveTable} className="space-y-4">
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            Nome ou Número da Mesa
                        </label>
                        <input
                            autoFocus
                            value={tableName}
                            onChange={(e) => setTableName(e.target.value)}
                            placeholder="Ex.: Mesa 01"
                            required
                            maxLength={50}
                            className="w-full rounded-xl border border-white/10 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-purple-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                            Quantidade de Lugares
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={100}
                            value={seats}
                            onChange={(e) => setSeats(Number(e.target.value))}
                            required
                            className="w-full rounded-xl border border-white/10 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-purple-500 focus:outline-none"
                        />
                    </div>
                    <div className="flex w-full flex-col-reverse gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setFormOpen(false)}
                            className="w-full rounded-xl border border-white/10 bg-slate-800 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            style={{ backgroundColor: 'var(--brand-primary)' }}
                            className="w-full rounded-xl py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 transition cursor-pointer"
                        >
                            Salvar
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal Abrir Comanda */}
            <Modal
                open={!!opening}
                onClose={() => setOpening(null)}
                title={opening ? `Abrir ${opening.name}` : 'Abrir Comanda'}
                subtitle="Defina o atendimento e a quantidade de pessoas"
                maxWidth="md"
            >
                {opening && (
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            router.post(
                                '/mesas/sessoes',
                                {
                                    restaurant_table_id: opening.id,
                                    party_size: partySize,
                                    waiter_user_id: typeof waiterAssignment === 'number' ? waiterAssignment : null,
                                    waiter_unassigned: waiterAssignment === 'unassigned',
                                },
                                { onSuccess: () => setOpening(null) }
                            );
                        }}
                        className="space-y-4"
                    >
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                Pessoas na mesa (máx. {opening.seats})
                            </label>
                            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-800 px-3.5 py-2">
                                <Users className="w-4 h-4 text-slate-400" />
                                <input
                                    type="number"
                                    min={1}
                                    max={opening.seats}
                                    value={partySize}
                                    onChange={(e) => setPartySize(Number(e.target.value))}
                                    required
                                    className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                                Garçom responsável
                            </label>
                            <select
                                value={waiterAssignment}
                                onChange={(event) => {
                                    const value = event.target.value;
                                    setWaiterAssignment(value === 'opener' || value === 'unassigned' ? value : Number(value));
                                }}
                                className="w-full rounded-xl border border-white/10 bg-slate-800 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                            >
                                <option value="opener">Usuário que abriu a comanda</option>
                                <option value="unassigned">Sem garçom (atribuir no primeiro atendimento)</option>
                                {waiters.map((waiter) => (
                                    <option key={waiter.id} value={waiter.id}>{waiter.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="flex gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setOpening(null)}
                                className="flex-1 rounded-xl border border-white/10 bg-slate-800 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition cursor-pointer"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 transition cursor-pointer"
                            >
                                Abrir Comanda
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* Modal Confirmar Exclusão de Mesa */}
            <Modal
                open={!!tableToDelete}
                onClose={() => {
                    if (deleting === null) setTableToDelete(null);
                }}
                title="Excluir Mesa"
                subtitle="Confirme a remoção permanente do salão"
                maxWidth="md"
            >
                {tableToDelete && (
                    <div className="space-y-4">
                        <div className="flex items-start gap-3.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
                            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500/20 text-amber-400">
                                <AlertTriangle className="h-5 w-5" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-white">
                                    Deseja realmente excluir a mesa &ldquo;{tableToDelete.name}&rdquo;?
                                </p>
                                <p className="text-xs leading-relaxed text-slate-300">
                                    Esta ação removerá a mesa permanentemente e não poderá ser desfeita.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-2.5 text-xs">
                            <span className="flex items-center gap-2 font-semibold text-slate-200">
                                <Armchair className="h-4 w-4 text-slate-400" />
                                {tableToDelete.name}
                            </span>
                            <span className="flex items-center gap-1.5 text-slate-400">
                                <Users className="h-3.5 w-3.5" />
                                {tableToDelete.seats} lugares
                            </span>
                        </div>

                        <div className="flex gap-2.5 pt-1">
                            <button
                                type="button"
                                disabled={deleting !== null}
                                onClick={() => setTableToDelete(null)}
                                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
                            >
                                <X className="h-4 w-4" />
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={deleting !== null}
                                onClick={confirmDeleteTable}
                                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                            >
                                {deleting === tableToDelete.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Check className="h-4 w-4" />
                                )}
                                Confirmar Exclusão
                            </button>
                        </div>
                    </div>
                )}
            </Modal>

            {/* Modal Aviso - Mesa Ocupada / Exclusão Bloqueada */}
            <Modal
                open={!!blockedDelete}
                onClose={() => setBlockedDelete(null)}
                title="Exclusão Não Permitida"
                subtitle={
                    blockedDelete?.session
                        ? `A mesa ${blockedDelete.table.name} está com atendimento em andamento`
                        : 'Não foi possível concluir a exclusão'
                }
                maxWidth="md"
            >
                {blockedDelete && (
                    <div className="space-y-4">
                        <div className="flex items-start gap-3.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-4">
                            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-500/20 text-rose-400">
                                <AlertTriangle className="h-5 w-5" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-white">
                                    {blockedDelete.session
                                        ? `Mesa “${blockedDelete.table.name}” está ocupada`
                                        : `Não foi possível excluir “${blockedDelete.table.name}”`}
                                </p>
                                <p className="text-xs leading-relaxed text-slate-300">
                                    {blockedDelete.message}
                                </p>
                            </div>
                        </div>

                        {blockedDelete.session && (
                            <div className="space-y-2 rounded-xl border border-white/10 bg-slate-800/80 p-3.5 text-xs">
                                <div className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 font-bold text-white">
                                        <Wallet className="h-3.5 w-3.5 text-amber-400" />
                                        Comanda #{blockedDelete.session.id}
                                    </span>
                                    <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                        Em atendimento
                                    </span>
                                </div>
                                <div className="flex items-center justify-between text-slate-400">
                                    <span>{blockedDelete.session.party_size} pessoa(s)</span>
                                    <span className="font-bold text-white tabular-nums">
                                        {formatBRL(sessionTotal(blockedDelete.session))}
                                    </span>
                                </div>
                            </div>
                        )}

                        <div className="flex gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={() => setBlockedDelete(null)}
                                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-rose-700"
                            >
                                <X className="h-4 w-4" />
                                Fechar
                            </button>
                            {blockedDelete.session && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const sessionId = blockedDelete.session!.id;
                                        setBlockedDelete(null);
                                        router.visit(`/mesas/sessoes/${sessionId}`);
                                    }}
                                    className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
                                >
                                    <CreditCard className="h-4 w-4" />
                                    Acessar Comanda
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </Modal>

            <OrderPrintModal
                open={!!completedOrder}
                onClose={() => setCompletedOrder(null)}
                order={completedOrder}
                title="Comanda Fechada!"
                printerRole="kitchen"
            />
        </AppLayout>
    );
}
