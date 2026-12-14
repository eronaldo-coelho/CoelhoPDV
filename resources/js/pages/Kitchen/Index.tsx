import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import AppLayout from '@/components/AppLayout';
import ThermalReceiptModal from '@/components/ThermalReceiptModal';
import {
    playKitchenBell,
    printKitchenTicketAutomatically,
    unlockKitchenAudio,
    type ThermalReceiptData,
} from '@/lib/thermalPrint';
import {
    Check,
    ChefHat,
    Clock,
    Columns3,
    Flame,
    LayoutGrid,
    Printer,
    RefreshCw,
    Search,
    Truck,
    Users,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';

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
    status: 'queued' | 'preparing' | 'ready' | 'served' | string;
    notes?: string | null;
    submitted_at: string;
    accepted_at: string | null;
    ready_at: string | null;
    estimated_minutes?: number | null;
    priority?: number | null;
    table_session?: {
        id?: number;
        restaurant_table?: { name: string } | null;
        party_size?: number | null;
        waiter?: { name: string } | null;
    } | null;
    order?: {
        code: string;
        customer?: { name: string } | null;
        delivery_address?: string | null;
        delivery_neighborhood?: string | null;
    } | null;
    items: TicketItem[];
}

interface Props {
    tickets: Ticket[];
}

interface ColumnConfig {
    id: 'queued' | 'preparing' | 'ready';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    headerBg: string;
    headerText: string;
    badgeBg: string;
    borderAccent: string;
    dotColor: string;
}

const COLUMNS: ColumnConfig[] = [
    {
        id: 'queued',
        label: 'Aguardando Preparo',
        icon: Clock,
        headerBg: 'bg-amber-50/90',
        headerText: 'text-amber-900',
        badgeBg: 'bg-amber-500 text-white',
        borderAccent: 'border-t-amber-500',
        dotColor: 'bg-amber-500',
    },
    {
        id: 'preparing',
        label: 'Em Preparo',
        icon: Flame,
        headerBg: 'bg-blue-50/90',
        headerText: 'text-blue-900',
        badgeBg: 'bg-blue-600 text-white',
        borderAccent: 'border-t-blue-500',
        dotColor: 'bg-blue-500',
    },
    {
        id: 'ready',
        label: 'Pronto para Entrega',
        icon: Check,
        headerBg: 'bg-emerald-50/90',
        headerText: 'text-emerald-900',
        badgeBg: 'bg-emerald-600 text-white',
        borderAccent: 'border-t-emerald-500',
        dotColor: 'bg-emerald-500',
    },
];

const NEXT_STATUS: Record<string, string> = {
    queued: 'preparing',
    preparing: 'ready',
    ready: 'served',
};

function ticketToThermalData(ticket: Ticket): ThermalReceiptData {
    return {
        kind: 'kitchen_ticket',
        title: 'COMANDA DE COZINHA',
        code: ticket.order?.code ?? `Ticket #${ticket.id}`,
        tableName: ticket.order ? 'DELIVERY' : ticket.table_session?.restaurant_table?.name ?? 'Pedido',
        sequence: ticket.sequence,
        partySize: ticket.table_session?.party_size ?? null,
        waiterName: ticket.table_session?.waiter?.name ?? null,
        customerName: ticket.order?.customer?.name ?? null,
        deliveryAddress: [ticket.order?.delivery_address, ticket.order?.delivery_neighborhood]
            .filter(Boolean)
            .join(' • ') || null,
        createdAt: ticket.submitted_at,
        notes: ticket.notes ?? null,
        items: ticket.items.map((item) => ({
            name: item.product_name,
            quantity: item.quantity,
            complements: (item.complements ?? []).map((c) =>
                c.group_name ? `${c.group_name}: ${c.name}` : c.name
            ),
            notes: item.notes ?? null,
        })),
    };
}

export default function Index({ tickets }: Props) {
    const { auth, printerConfig } = usePage<{
        auth?: {
            user?: { is_admin?: boolean } | null;
            permissions?: string[];
        };
        printerConfig?: { auto_print?: boolean } | null;
    }>().props;
    const canMarkDelivered = Boolean(auth?.user?.is_admin || auth?.permissions?.includes('garcom'));
    const autoPrint = Boolean(printerConfig?.auto_print);
    const [viewMode, setViewMode] = useState<'kanban' | 'grid'>('kanban');
    const [searchQuery, setSearchQuery] = useState('');
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [updatingAutoPrint, setUpdatingAutoPrint] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(() => {
        try {
            return window.localStorage.getItem('coelhopdv:kitchen_sound_enabled') !== 'false';
        } catch {
            return true;
        }
    });
    const [refreshing, setRefreshing] = useState(false);
    const [previewReceipt, setPreviewReceipt] = useState<ThermalReceiptData | null>(null);

    const seenTicketIdsRef = useRef<Set<number> | null>(null);

    // Atualiza relógio para tempo decorrido
    useEffect(() => {
        const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        const unlock = () => {
            void unlockKitchenAudio();
        };
        window.addEventListener('pointerdown', unlock, { once: true });
        window.addEventListener('keydown', unlock, { once: true });
        return () => {
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', unlock);
        };
    }, []);

    // Polling automático a cada 8s
    useEffect(() => {
        const timer = window.setInterval(() => {
            router.reload({ only: ['tickets'] });
        }, 8000);
        return () => window.clearInterval(timer);
    }, []);

    // Detecta novos tickets na fila para alerta sonoro e auto-impressão
    useEffect(() => {
        if (seenTicketIdsRef.current === null) {
            seenTicketIdsRef.current = new Set(tickets.map((t) => t.id));
            return;
        }

        const newQueued = tickets.filter(
            (t) => t.status === 'queued' && !seenTicketIdsRef.current!.has(t.id)
        );

        tickets.forEach((t) => seenTicketIdsRef.current!.add(t.id));

        if (newQueued.length > 0) {
            if (soundEnabled) {
                void playKitchenBell();
            }
            if (autoPrint) {
                newQueued.forEach((ticket, idx) => {
                    window.setTimeout(() => {
                        void printKitchenTicketAutomatically(ticket.id, ticketToThermalData(ticket)).catch((error: unknown) => {
                            console.error('Falha ao imprimir ticket automaticamente na cozinha.', error);
                        });
                    }, idx * 400);
                });
            }
        }
    }, [tickets, autoPrint, soundEnabled]);

    const handleToggleAutoPrint = () => {
        if (updatingAutoPrint) return;

        const nextVal = !autoPrint;
        setUpdatingAutoPrint(true);
        router.patch(
            '/cozinha/auto-impressao',
            { enabled: nextVal },
            {
                preserveScroll: true,
                onFinish: () => setUpdatingAutoPrint(false),
            },
        );
    };

    const handleManualRefresh = () => {
        setRefreshing(true);
        router.reload({
            only: ['tickets'],
            onFinish: () => setRefreshing(false),
        });
    };

    const advanceTicket = (ticket: Ticket) => {
        const nextStatus = NEXT_STATUS[ticket.status];
        if (!nextStatus) return;
        if (nextStatus === 'served' && !canMarkDelivered) return;
        router.patch(
            `/cozinha/tickets/${ticket.id}`,
            { status: nextStatus },
            { preserveScroll: true }
        );
    };

    const filteredTickets = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return tickets;
        return tickets.filter((ticket) => {
            const tableName = (ticket.order?.code ?? ticket.table_session?.restaurant_table?.name ?? 'delivery').toLowerCase();
            const customerName = (ticket.order?.customer?.name ?? '').toLowerCase();
            const hasItem = ticket.items.some((item) =>
                item.product_name.toLowerCase().includes(q)
            );
            const hasNotes = (ticket.notes ?? '').toLowerCase().includes(q);
            return (
                tableName.includes(q) ||
                customerName.includes(q) ||
                String(ticket.id).includes(q) ||
                hasItem ||
                hasNotes
            );
        });
    }, [tickets, searchQuery]);

    const ticketsByStatus = useMemo(() => {
        const grouped: Record<'queued' | 'preparing' | 'ready', Ticket[]> = {
            queued: [],
            preparing: [],
            ready: [],
        };
        filteredTickets.forEach((ticket) => {
            if (ticket.status === 'queued' || ticket.status === 'preparing' || ticket.status === 'ready') {
                grouped[ticket.status].push(ticket);
            }
        });
        return grouped;
    }, [filteredTickets]);

    const elapsedMinutes = (submittedAt: string) => {
        const diff = nowMs - new Date(submittedAt).getTime();
        return Math.max(0, Math.floor(diff / 60000));
    };

    const getUrgencyBadge = (ticket: Ticket) => {
        const mins = elapsedMinutes(ticket.submitted_at);
        const est = ticket.estimated_minutes ?? 20;
        if (mins > est + 10) {
            return { label: 'Crítico', cls: 'bg-rose-100 text-rose-800 border-rose-200' };
        }
        if (mins > est + 5) {
            return { label: 'Urgente', cls: 'bg-orange-100 text-orange-800 border-orange-200' };
        }
        if (mins > est) {
            return { label: 'Atenção', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
        }
        return null;
    };

    const renderTicketCard = (ticket: Ticket) => {
        const mins = elapsedMinutes(ticket.submitted_at);
        const urgency = getUrgencyBadge(ticket);
        const submittedHour = new Date(ticket.submitted_at).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
        });

        const buttonConfig =
            ticket.status === 'queued'
                ? {
                      label: 'Iniciar Preparo',
                      icon: Flame,
                      cls: 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white shadow-xs',
                  }
                : ticket.status === 'preparing'
                  ? {
                        label: 'Marcar Pronto',
                        icon: Check,
                        cls: 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs',
                    }
                  : {
                        label: 'Marcar Entregue',
                        icon: Check,
                        cls: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs',
                    };

        const ActionIcon = buttonConfig.icon;

        return (
            <motion.article
                key={ticket.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                className={`rounded-xl border bg-white p-3.5 shadow-xs transition-shadow hover:shadow-md ${
                    ticket.status === 'ready'
                        ? 'border-emerald-300 ring-1 ring-emerald-400/30'
                        : 'border-slate-200/90'
                }`}
            >
                {/* Cabeçalho do ticket */}
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 truncate">
                                {ticket.order ? `DELIVERY • ${ticket.order.code}` : ticket.table_session?.restaurant_table?.name ?? 'Pedido'}
                            </span>
                            <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-bold ${ticket.order ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-600'}`}>
                                {ticket.order && <Truck className="h-3 w-3" />}
                                {ticket.order ? 'DELIVERY' : `Rodada #${ticket.sequence}`}
                            </span>
                            {urgency && (
                                <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${urgency.cls}`}>
                                    {urgency.label}
                                </span>
                            )}
                        </div>
                        <div className="mt-1 flex items-center gap-2.5 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {submittedHour} ({mins} min)
                            </span>
                            {ticket.table_session?.party_size && (
                                <span className="flex items-center gap-1">
                                    <Users className="w-3 h-3" />
                                    {ticket.table_session.party_size}
                                </span>
                            )}
                            {ticket.order?.customer?.name && (
                                <span className="font-semibold text-slate-700">{ticket.order.customer.name}</span>
                            )}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setPreviewReceipt(ticketToThermalData(ticket))}
                        title="Imprimir comanda térmica"
                        className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:border-purple-300 hover:bg-purple-50 hover:text-purple-700 cursor-pointer"
                    >
                        <Printer className="w-4 h-4" />
                    </button>
                </div>

                {/* Itens do ticket */}
                <div className="py-2.5 space-y-2">
                    {ticket.items.map((item) => (
                        <div
                            key={item.id}
                            className="border-b border-dashed border-slate-100 pb-2 last:border-b-0 last:pb-0"
                        >
                            <div className="flex items-start gap-2">
                                <span className="mt-0.5 shrink-0 rounded-md bg-purple-100 px-1.5 py-0.5 text-xs font-extrabold text-purple-800 tabular-nums">
                                    {item.quantity}×
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-bold text-slate-900 leading-snug">
                                        {item.product_name}
                                    </p>
                                    {item.complements?.map((c, idx) => (
                                        <p key={idx} className="text-xs text-slate-500 mt-0.5">
                                            + {c.group_name ? `${c.group_name}: ` : ''}
                                            {c.name}
                                        </p>
                                    ))}
                                    {item.notes && (
                                        <p className="mt-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                            Obs: {item.notes}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}

                    {ticket.notes && (
                        <div className="rounded-lg border border-amber-200/80 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                            Obs. rodada: {ticket.notes}
                        </div>
                    )}
                </div>

                {/* Ação */}
                {(ticket.status !== 'ready' || (canMarkDelivered && !ticket.order)) && (
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => advanceTicket(ticket)}
                            disabled={ticket.status === 'served'}
                            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition active:scale-[0.98] disabled:opacity-40 ${buttonConfig.cls}`}
                        >
                            <ActionIcon className="w-3.5 h-3.5" />
                            {buttonConfig.label}
                        </button>
                    </div>
                )}
            </motion.article>
        );
    };

    return (
        <AppLayout title="Cozinha (KDS)">
            <Head title="Cozinha (KDS)" />

            <div className="min-h-screen bg-slate-50/70 pb-10">
                {/* Top Header */}
                <div className="bg-white border-b border-slate-200/80 sticky top-0 z-20">
                    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4">
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex flex-1 flex-wrap items-center gap-2">
                                {/* Busca */}
                                <div className="relative min-w-[220px] flex-1">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Buscar mesa, item..."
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

                                {/* Auto-impressão térmica */}
                                <button
                                    type="button"
                                    onClick={handleToggleAutoPrint}
                                    disabled={updatingAutoPrint}
                                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                        autoPrint
                                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    } disabled:cursor-wait disabled:opacity-60`}
                                    title="Controla a impressão automática de comandas em todo o sistema"
                                >
                                    <Printer className="w-3.5 h-3.5" />
                                    {autoPrint ? 'Auto-impressão ON' : 'Auto-impressão OFF'}
                                </button>

                                {/* Som */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        void unlockKitchenAudio();
                                        setSoundEnabled((enabled) => {
                                            const nextEnabled = !enabled;
                                            try {
                                                window.localStorage.setItem('coelhopdv:kitchen_sound_enabled', String(nextEnabled));
                                            } catch {
                                                // Keep sound preference in memory when storage is unavailable.
                                            }
                                            return nextEnabled;
                                        });
                                    }}
                                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                                        soundEnabled
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                                    }`}
                                    title="Alerta sonoro para novos pedidos"
                                >
                                    {soundEnabled ? (
                                        <Volume2 className="w-3.5 h-3.5" />
                                    ) : (
                                        <VolumeX className="w-3.5 h-3.5" />
                                    )}
                                    Som
                                </button>

                                {/* Modo de visualização */}
                                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('kanban')}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                            viewMode === 'kanban'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        <Columns3 className="w-3.5 h-3.5" />
                                        Kanban
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('grid')}
                                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                            viewMode === 'grid'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                        Grade
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleManualRefresh}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
                                    title="Atualizar fila agora"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                                    Atualizar
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Conteúdo */}
                <div className="max-w-[1600px] mx-auto px-4 sm:px-6 pt-6">
                    {viewMode === 'kanban' ? (
                        <div className="grid grid-cols-1 gap-4 lg:h-[calc(100dvh-14rem)] lg:min-h-[360px] lg:grid-cols-3 lg:items-stretch">
                            {COLUMNS.map((col) => {
                                const colTickets = ticketsByStatus[col.id];
                                const Icon = col.icon;

                                return (
                                    <div
                                        key={col.id}
                                        className={`flex min-h-0 flex-col rounded-2xl bg-slate-100/80 border border-slate-200/80 border-t-4 ${col.borderAccent}`}
                                    >
                                        <div
                                            className={`px-4 py-3 rounded-t-xl flex items-center justify-between ${col.headerBg} border-b border-slate-200/60`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="relative flex h-2.5 w-2.5">
                                                    {col.id === 'queued' && colTickets.length > 0 && (
                                                        <span
                                                            className={`animate-ping absolute inline-flex h-full w-full rounded-full ${col.dotColor} opacity-75`}
                                                        />
                                                    )}
                                                    <span
                                                        className={`relative inline-flex rounded-full h-2.5 w-2.5 ${col.dotColor}`}
                                                    />
                                                </span>
                                                <Icon className={`w-4 h-4 ${col.headerText}`} />
                                                <h2 className={`text-sm font-bold ${col.headerText}`}>
                                                    {col.label}
                                                </h2>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${col.badgeBg}`}>
                                                {colTickets.length}
                                            </span>
                                        </div>

                                        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                                            <AnimatePresence mode="popLayout">
                                                {colTickets.length === 0 ? (
                                                    <motion.div
                                                        key={`empty-${col.id}`}
                                                        initial={{ opacity: 0 }}
                                                        animate={{ opacity: 1 }}
                                                        exit={{ opacity: 0 }}
                                                        className="h-32 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-xs text-center px-4"
                                                    >
                                                        <Icon className="w-6 h-6 mb-1.5 opacity-40" />
                                                        <span>Nenhum pedido nesta etapa</span>
                                                    </motion.div>
                                                ) : (
                                                    colTickets.map((ticket) => renderTicketCard(ticket))
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : filteredTickets.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
                                <ChefHat className="w-6 h-6" />
                            </div>
                            <h3 className="mt-3 text-sm font-bold text-slate-900">
                                Nenhum pedido na fila
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                                Novos pedidos enviados pelas mesas aparecerão aqui automaticamente.
                            </p>
                        </div>
                    ) : (
                        <motion.div
                            layout
                            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                        >
                            <AnimatePresence mode="popLayout">
                                {filteredTickets.map((ticket) => renderTicketCard(ticket))}
                            </AnimatePresence>
                        </motion.div>
                    )}
                </div>
            </div>

            <ThermalReceiptModal
                open={!!previewReceipt}
                onClose={() => setPreviewReceipt(null)}
                receipt={previewReceipt}
            />
        </AppLayout>
    );
}
