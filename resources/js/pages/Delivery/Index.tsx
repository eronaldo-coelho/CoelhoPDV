import React, { useEffect, useState, useMemo } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { motion, AnimatePresence } from 'framer-motion';
import AppLayout from '../../components/AppLayout';
import OrderPrintModal, { PrintableOrder } from '../../components/OrderPrintModal';
import {
    Truck,
    Plus,
    MapPin,
    Phone,
    Clock,
    CheckCircle2,
    XCircle,
    Printer,
    CreditCard,
    UserCheck,
    X,
    Search,
    GripVertical,
    Eye,
    ChefHat,
    PackageCheck,
    AlertTriangle,
    ArrowRight,
    FileText,
    Sparkles,
} from 'lucide-react';

interface OrderItem {
    id: number;
    product_name: string;
    complements?: Array<{ id?: number; name: string; price?: number }> | null;
    quantity: number;
    unit_price: number;
    total_price: number;
}

type OrderStatus = 'pending' | 'preparing' | 'ready_for_delivery' | 'out_for_delivery' | 'delivered' | 'cancelled';

interface DeliveryOrder extends PrintableOrder {
    id: number;
    code: string;
    status: OrderStatus;
    payment_method: string;
    total: number;
    delivery_fee?: number | null;
    delivery_address?: string | null;
    delivery_neighborhood?: string | null;
    driver_name?: string | null;
    driver?: { id: number; name: string; phone?: string | null } | null;
    notes?: string | null;
    created_at: string;
    customer?: { id: number; name: string; phone?: string | null } | null;
    items: OrderItem[];
}

interface DeliveryIndexProps {
    orders: DeliveryOrder[];
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const formatTimeAndElapsed = (dateStr: string, nowMs: number) => {
    if (!dateStr) return { hora: '', elapsed: '', minutes: 0 };
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return { hora: dateStr, elapsed: '', minutes: 0 };

    const hora = new Intl.DateTimeFormat('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);

    const diffMin = Math.max(0, Math.floor((nowMs - date.getTime()) / 60000));
    let elapsed = 'agora';
    if (diffMin >= 1 && diffMin < 60) elapsed = `há ${diffMin} min`;
    else if (diffMin >= 60) {
        const hours = Math.floor(diffMin / 60);
        const mins = diffMin % 60;
        elapsed = mins > 0 ? `há ${hours}h ${mins}m` : `há ${hours}h`;
    }

    return { hora, elapsed, minutes: diffMin };
};

const formatPaymentLabel = (method: string) => {
    const map: Record<string, string> = {
        pix: 'PIX',
        dinheiro: 'Dinheiro',
        credito: 'Crédito',
        debito: 'Débito',
        mercadopago_point: 'Maquininha Mercado Pago',
    };
    return map[(method || '').toLowerCase()] || method || 'Não informado';
};

interface ColumnConfig {
    id: OrderStatus;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    headerBg: string;
    headerText: string;
    badgeBg: string;
    borderAccent: string;
    dropHighlight: string;
    dotColor: string;
}

const COLUMNS: ColumnConfig[] = [
    {
        id: 'pending',
        label: 'Aguardando Aprovação',
        shortLabel: 'Aguardando',
        icon: Clock,
        headerBg: 'bg-amber-50/90',
        headerText: 'text-amber-900',
        badgeBg: 'bg-amber-500 text-white',
        borderAccent: 'border-t-amber-500',
        dropHighlight: 'ring-2 ring-amber-400 bg-amber-50/60 border-amber-400',
        dotColor: 'bg-amber-500',
    },
    {
        id: 'preparing',
        label: 'Em Preparo',
        shortLabel: 'Em Preparo',
        icon: ChefHat,
        headerBg: 'bg-blue-50/90',
        headerText: 'text-blue-900',
        badgeBg: 'bg-blue-600 text-white',
        borderAccent: 'border-t-blue-500',
        dropHighlight: 'ring-2 ring-blue-400 bg-blue-50/60 border-blue-400',
        dotColor: 'bg-blue-500',
    },
    {
        id: 'ready_for_delivery',
        label: 'Pronto para Entrega',
        shortLabel: 'Pronto',
        icon: PackageCheck,
        headerBg: 'bg-emerald-50/90',
        headerText: 'text-emerald-900',
        badgeBg: 'bg-emerald-600 text-white',
        borderAccent: 'border-t-emerald-500',
        dropHighlight: 'ring-2 ring-emerald-400 bg-emerald-50/60 border-emerald-400',
        dotColor: 'bg-emerald-500',
    },
    {
        id: 'out_for_delivery',
        label: 'Saiu para Entrega',
        shortLabel: 'Em Rota',
        icon: Truck,
        headerBg: 'bg-indigo-50/90',
        headerText: 'text-indigo-900',
        badgeBg: 'bg-indigo-600 text-white',
        borderAccent: 'border-t-indigo-500',
        dropHighlight: 'ring-2 ring-indigo-400 bg-indigo-50/60 border-indigo-400',
        dotColor: 'bg-indigo-500',
    },
    {
        id: 'delivered',
        label: 'Entregues',
        shortLabel: 'Entregues',
        icon: PackageCheck,
        headerBg: 'bg-emerald-50/90',
        headerText: 'text-emerald-900',
        badgeBg: 'bg-emerald-600 text-white',
        borderAccent: 'border-t-emerald-500',
        dropHighlight: 'ring-2 ring-emerald-400 bg-emerald-50/60 border-emerald-400',
        dotColor: 'bg-emerald-500',
    },
    {
        id: 'cancelled',
        label: 'Cancelados',
        shortLabel: 'Cancelados',
        icon: XCircle,
        headerBg: 'bg-rose-50/90',
        headerText: 'text-rose-900',
        badgeBg: 'bg-rose-600 text-white',
        borderAccent: 'border-t-rose-500',
        dropHighlight: 'ring-2 ring-rose-400 bg-rose-50/60 border-rose-400',
        dotColor: 'bg-rose-500',
    },
];

export default function DeliveryIndex({ orders = [] }: DeliveryIndexProps) {
    const { flash, auth } = usePage<{
        flash?: { lastOrder?: PrintableOrder };
        auth?: { permissions?: string[]; user?: { is_admin?: boolean } };
    }>().props;
    const canDispatch = Boolean(auth?.user?.is_admin || auth?.permissions?.includes('delivery.drivers'));
    const canSkipKitchen = Boolean(
        canDispatch && auth?.permissions?.includes('delivery') && auth?.permissions?.includes('cozinha')
    );

    const [printOrder, setPrintOrder] = useState<PrintableOrder | null>(flash?.lastOrder ?? null);
    const [autoKitchenOrderId, setAutoKitchenOrderId] = useState<number | null>(() => flash?.lastOrder?.id ?? null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showCancelled, setShowCancelled] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());

    // Modals
    const [detailOrder, setDetailOrder] = useState<DeliveryOrder | null>(null);
    const [confirmTransition, setConfirmTransition] = useState<{
        order: DeliveryOrder;
        targetStatus: OrderStatus;
    } | null>(null);
    const [cancellingOrder, setCancellingOrder] = useState<DeliveryOrder | null>(null);
    const [cancelReason, setCancelReason] = useState('');
    const [updatingId, setUpdatingId] = useState<number | null>(null);

    // Drag & Drop state
    const [draggedOrder, setDraggedOrder] = useState<DeliveryOrder | null>(null);
    const [dragOverColumn, setDragOverColumn] = useState<OrderStatus | null>(null);

    useEffect(() => {
        if (flash?.lastOrder) {
            setPrintOrder(flash.lastOrder);
            setAutoKitchenOrderId(flash.lastOrder.id);
        }
    }, [flash?.lastOrder]);

    // Update elapsed times every 30s
    useEffect(() => {
        const timer = setInterval(() => setNowMs(Date.now()), 30000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const timer = window.setInterval(() => router.reload({ only: ['orders'] }), 8000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        setDetailOrder((current) => current ? orders.find((order) => order.id === current.id) ?? current : null);
    }, [orders]);

    const allowedTransitions = (status: OrderStatus): OrderStatus[] => {
        if (status === 'pending') return ['preparing', 'cancelled'];
        if (status === 'preparing') return [...(canSkipKitchen ? ['out_for_delivery' as const] : []), 'cancelled'];
        if (status === 'ready_for_delivery') return [...(canDispatch ? ['out_for_delivery' as const] : []), 'cancelled'];
        if (status === 'out_for_delivery') return canDispatch ? ['delivered'] : [];
        return [];
    };

    const nextAction = (status: OrderStatus) => {
        if (status === 'pending') return { status: 'preparing' as const, label: 'Aceitar', color: 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white' };
        if (status === 'preparing' && canSkipKitchen) return { status: 'out_for_delivery' as const, label: 'Despachar', color: 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white' };
        if (status === 'ready_for_delivery' && canDispatch) return { status: 'out_for_delivery' as const, label: 'Despachar', color: 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white' };
        if (status === 'out_for_delivery' && canDispatch) return { status: 'delivered' as const, label: 'Finalizar', color: 'bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white' };
        return null;
    };

    const filteredOrders = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return orders;
        return orders.filter((o) => {
            const code = (o.code || '').toLowerCase();
            const customer = (o.customer?.name || '').toLowerCase();
            const phone = (o.customer?.phone || '').toLowerCase();
            const neighborhood = (o.delivery_neighborhood || '').toLowerCase();
            return code.includes(q) || customer.includes(q) || phone.includes(q) || neighborhood.includes(q);
        });
    }, [orders, searchQuery]);

    const ordersByStatus = useMemo(() => {
        const map: Record<OrderStatus, DeliveryOrder[]> = {
            pending: [],
            preparing: [],
            ready_for_delivery: [],
            out_for_delivery: [],
            delivered: [],
            cancelled: [],
        };
        for (const order of filteredOrders) {
            if (map[order.status]) {
                map[order.status].push(order);
            }
        }
        return map;
    }, [filteredOrders]);

    const visibleColumns = useMemo(
        () => COLUMNS.filter((col) => col.id !== 'cancelled' || showCancelled || ordersByStatus.cancelled.length > 0),
        [showCancelled, ordersByStatus.cancelled.length]
    );

    const executeStatusUpdate = (orderId: number, status: OrderStatus, reason?: string | null) => {
        setUpdatingId(orderId);
        router.patch(
            `/delivery/orders/${orderId}/status`,
            {
                status,
                ...(reason !== undefined ? { cancellation_reason: reason } : {}),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setConfirmTransition(null);
                    setCancellingOrder(null);
                    setCancelReason('');
                    if (detailOrder?.id === orderId) {
                        setDetailOrder(null);
                    }
                },
                onFinish: () => setUpdatingId(null),
            }
        );
    };

    const requestStatusChange = (order: DeliveryOrder, targetStatus: OrderStatus) => {
        if (order.status === targetStatus) return;
        const allowed = allowedTransitions(order.status);
        if (!allowed.includes(targetStatus)) return;

        if (targetStatus === 'cancelled') {
            setCancellingOrder(order);
            return;
        }
        setConfirmTransition({ order, targetStatus });
    };

    // Drag handlers
    const handleDragStart = (e: React.DragEvent, order: DeliveryOrder) => {
        setDraggedOrder(order);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(order.id));
    };

    const handleDragEnd = () => {
        setDraggedOrder(null);
        setDragOverColumn(null);
    };

    const handleDragOver = (e: React.DragEvent, colId: OrderStatus) => {
        if (!draggedOrder) return;
        const allowed = allowedTransitions(draggedOrder.status);
        if (allowed.includes(colId)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dragOverColumn !== colId) {
                setDragOverColumn(colId);
            }
        }
    };

    const handleDragLeave = () => {
        setDragOverColumn(null);
    };

    const handleDrop = (e: React.DragEvent, colId: OrderStatus) => {
        e.preventDefault();
        setDragOverColumn(null);
        if (!draggedOrder) return;
        requestStatusChange(draggedOrder, colId);
        setDraggedOrder(null);
    };

    const getColumnMeta = (status: OrderStatus) => COLUMNS.find((c) => c.id === status) ?? COLUMNS[0];

    return (
        <AppLayout>
            <Head title="Gestor de Pedidos Delivery" />

            <div className="flex min-h-0 flex-1 flex-col bg-slate-50/70 pb-10 xl:pb-0">
                {/* Top Header */}
                <div className="bg-white border-b border-slate-200/80 sticky top-0 z-20">
                    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-4">
                        <div className="flex flex-wrap items-center gap-4">
                            <div className="flex flex-1 flex-wrap items-center gap-2.5">
                                {/* Search */}
                                <div className="relative min-w-[220px] flex-1">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Buscar pedido, cliente, bairro..."
                                        className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 transition"
                                    />
                                    {searchQuery && (
                                        <button
                                            onClick={() => setSearchQuery('')}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setShowCancelled((v) => !v)}
                                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                                        showCancelled
                                            ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    {showCancelled ? 'Ocultar Cancelados' : 'Mostrar Cancelados'}
                                </button>

                                <Link
                                    href="/delivery/area"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition"
                                >
                                    <MapPin className="w-4 h-4 text-slate-500" />
                                    Área de Entrega
                                </Link>

                                <Link
                                    href="/delivery/novo"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] shadow-sm transition"
                                >
                                    <Plus className="w-4 h-4" />
                                    Novo Pedido
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Kanban Board */}
                <div className="mx-auto flex w-full max-w-[1600px] flex-col px-4 pt-6 sm:px-6 xl:min-h-0 xl:flex-1">
                    <div className="flex gap-4 overflow-x-auto pb-4 snap-x xl:min-h-[420px] xl:flex-1 xl:items-stretch">
                        {visibleColumns.map((col) => {
                            const colOrders = ordersByStatus[col.id] || [];
                            const Icon = col.icon;
                            const isDropTarget = dragOverColumn === col.id;
                            const isAllowedTarget =
                                draggedOrder !== null &&
                                allowedTransitions(draggedOrder.status).includes(col.id);

                            return (
                                <div
                                    key={col.id}
                                    onDragOver={(e) => handleDragOver(e, col.id)}
                                    onDragLeave={handleDragLeave}
                                    onDrop={(e) => handleDrop(e, col.id)}
                                    className={`flex shrink-0 flex-col rounded-2xl bg-slate-100/80 border border-slate-200/80 border-t-4 w-[320px] sm:w-[340px] xl:min-h-0 ${col.borderAccent} transition-all duration-200 snap-start ${
                                        isDropTarget
                                            ? col.dropHighlight
                                            : draggedOrder && isAllowedTarget
                                              ? 'border-dashed border-slate-400 bg-white/70'
                                              : ''
                                    }`}
                                >
                                    {/* Column Header */}
                                    <div className={`px-4 py-3 rounded-t-xl flex items-center justify-between ${col.headerBg} border-b border-slate-200/60`}>
                                        <div className="flex items-center gap-2">
                                            <span className="relative flex h-2.5 w-2.5">
                                                {col.id === 'pending' && colOrders.length > 0 && (
                                                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${col.dotColor} opacity-75`} />
                                                )}
                                                <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${col.dotColor}`} />
                                            </span>
                                            <Icon className={`w-4 h-4 ${col.headerText}`} />
                                            <h2 className={`text-sm font-bold ${col.headerText}`}>{col.label}</h2>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${col.badgeBg}`}>
                                            {colOrders.length}
                                        </span>
                                    </div>

                                    {/* Column Body */}
                                    <div className="min-h-0 space-y-3 overflow-y-auto p-3 xl:flex-1">
                                        <AnimatePresence mode="popLayout">
                                            {colOrders.length === 0 ? (
                                                <motion.div
                                                    key={`empty-${col.id}`}
                                                    initial={{ opacity: 0 }}
                                                    animate={{ opacity: 1 }}
                                                    exit={{ opacity: 0 }}
                                                    className="h-32 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-xs text-center px-4"
                                                >
                                                    <Icon className="w-6 h-6 mb-1.5 opacity-40" />
                                                    <span>
                                                        {isAllowedTarget
                                                            ? 'Solte o pedido aqui'
                                                            : 'Nenhum pedido nesta etapa'}
                                                    </span>
                                                </motion.div>
                                            ) : (
                                                colOrders.map((order) => {
                                                    const { hora, elapsed, minutes } = formatTimeAndElapsed(
                                                        order.created_at,
                                                        nowMs
                                                    );
                                                    const isUrgent =
                                                        (order.status === 'pending' || order.status === 'preparing' || order.status === 'ready_for_delivery') &&
                                                        minutes >= 30;
                                                    const action = nextAction(order.status);
                                                    const isDragging = draggedOrder?.id === order.id;

                                                    return (
                                                        <motion.div
                                                            key={order.id}
                                                            layout
                                                            initial={{ opacity: 0, y: 12, scale: 0.97 }}
                                                            animate={{ opacity: isDragging ? 0.5 : 1, y: 0, scale: 1 }}
                                                            exit={{ opacity: 0, scale: 0.94 }}
                                                            transition={{ duration: 0.2 }}
                                                            draggable
                                                            onDragStart={(e) =>
                                                                handleDragStart(e as unknown as React.DragEvent, order)
                                                            }
                                                            onDragEnd={handleDragEnd}
                                                            className={`group bg-white rounded-xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all cursor-grab active:cursor-grabbing overflow-hidden ${
                                                                isUrgent ? 'ring-1 ring-rose-300 border-rose-200' : ''
                                                            }`}
                                                        >
                                                            {/* Card Top */}
                                                            <div className="px-3.5 pt-3 pb-2 flex items-center justify-between border-b border-slate-100">
                                                                <div className="flex items-center gap-2">
                                                                    <GripVertical className="w-4 h-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                                                                    <span className="font-bold text-sm text-slate-900">
                                                                        #{order.code}
                                                                    </span>
                                                                </div>
                                                                <div
                                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                                                        isUrgent
                                                                            ? 'bg-rose-50 text-rose-700'
                                                                            : 'bg-slate-100 text-slate-600'
                                                                    }`}
                                                                >
                                                                    <Clock className="w-3 h-3" />
                                                                    <span>{hora}</span>
                                                                    {elapsed && <span className="opacity-75">• {elapsed}</span>}
                                                                </div>
                                                            </div>

                                                            {/* Card Body (clickable for details) */}
                                                            <div
                                                                onClick={() => setDetailOrder(order)}
                                                                className="p-3.5 space-y-2.5 cursor-pointer"
                                                            >
                                                                {order.status === 'ready_for_delivery' && (
                                                                    <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-800">
                                                                        <PackageCheck className="h-4 w-4" />
                                                                        Pronto na cozinha — aguardando despacho
                                                                    </div>
                                                                )}
                                                                <div className="flex items-start justify-between gap-2">
                                                                    <div>
                                                                        <p className="font-semibold text-sm text-slate-800 leading-tight">
                                                                            {order.customer?.name || 'Cliente avulso'}
                                                                        </p>
                                                                        {order.customer?.phone && (
                                                                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                                                                <Phone className="w-3 h-3" />
                                                                                {order.customer.phone}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                    <span className="text-sm font-bold text-slate-900 whitespace-nowrap">
                                                                        {formatBRL(order.total)}
                                                                    </span>
                                                                </div>

                                                                {(order.delivery_address || order.delivery_neighborhood) && (
                                                                    <div className="flex items-start gap-1.5 text-xs text-slate-600 bg-slate-50 rounded-lg p-2">
                                                                        <MapPin className="w-3.5 h-3.5 text-orange-500 flex-shrink-0 mt-0.5" />
                                                                        <span className="line-clamp-2">
                                                                            {order.delivery_address}
                                                                            {order.delivery_neighborhood
                                                                                ? ` • ${order.delivery_neighborhood}`
                                                                                : ''}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                                {(order.driver?.name || order.driver_name) && (
                                                                    <p className="flex items-center gap-1 text-xs text-slate-500">
                                                                        <Truck className="h-3.5 w-3.5" />
                                                                        Entregador: {order.driver?.name ?? order.driver_name}
                                                                    </p>
                                                                )}

                                                                {/* Items preview */}
                                                                <div className="text-xs text-slate-600 space-y-0.5">
                                                                    {order.items.slice(0, 2).map((item) => (
                                                                        <div key={item.id} className="space-y-0.5">
                                                                            <div className="flex justify-between gap-2">
                                                                                <span className="truncate">
                                                                                    <strong className="text-slate-800">
                                                                                        {item.quantity}x
                                                                                    </strong>{' '}
                                                                                    {item.product_name}
                                                                                </span>
                                                                            </div>
                                                                            {item.complements && item.complements.length > 0 && (
                                                                                <div className="pl-3 text-[11px] text-slate-400 space-y-0.5">
                                                                                    {item.complements.map((comp, idx) => (
                                                                                        <div key={idx} className="truncate">
                                                                                            + {comp.name}
                                                                                        </div>
                                                                                    ))}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    ))}
                                                                    {order.items.length > 2 && (
                                                                        <p className="text-[11px] font-medium text-orange-600">
                                                                            +{order.items.length - 2} item(ns) — ver detalhes
                                                                        </p>
                                                                    )}
                                                                </div>

                                                                {order.notes && (
                                                                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200/60 rounded-lg px-2 py-1 line-clamp-1">
                                                                        Obs: {order.notes}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Card Footer */}
                                                            <div className="px-3.5 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-white px-2 py-1 rounded-md border border-slate-200/80">
                                                                    <CreditCard className="w-3 h-3 text-slate-400" />
                                                                    {formatPaymentLabel(order.payment_method)}
                                                                </span>

                                                                <div className="flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setDetailOrder(order)}
                                                                        title="Ver detalhes"
                                                                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
                                                                    >
                                                                        <Eye className="w-4 h-4" />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setAutoKitchenOrderId(null);
                                                                            setPrintOrder(order);
                                                                        }}
                                                                        title="Imprimir cupom"
                                                                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/60 transition"
                                                                    >
                                                                        <Printer className="w-4 h-4" />
                                                                    </button>
                                                                    {action && (
                                                                        <button
                                                                            type="button"
                                                                            disabled={updatingId === order.id}
                                                                            onClick={() =>
                                                                                requestStatusChange(
                                                                                    order,
                                                                                    action.status
                                                                                )
                                                                            }
                                                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50 ${action.color}`}
                                                                        >
                                                                            {action.label}
                                                                            <ArrowRight className="w-3.5 h-3.5" />
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </motion.div>
                                                    );
                                                })
                                            )}
                                        </AnimatePresence>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Order Details Modal */}
            <AnimatePresence>
                {detailOrder && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                        onClick={() => setDetailOrder(null)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 12 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 12 }}
                            transition={{ duration: 0.18 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
                        >
                            {/* Modal Header */}
                            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                                <div>
                                    <div className="flex items-center gap-2.5">
                                        <h3 className="text-lg font-bold text-slate-900">
                                            Pedido #{detailOrder.code}
                                        </h3>
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                                getColumnMeta(detailOrder.status).badgeBg
                                            }`}
                                        >
                                            {getColumnMeta(detailOrder.status).label}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                                        <Clock className="w-3.5 h-3.5" />
                                        {(() => {
                                            const t = formatTimeAndElapsed(detailOrder.created_at, nowMs);
                                            return `${t.hora} (${t.elapsed})`;
                                        })()}
                                    </p>
                                </div>
                                <button
                                    onClick={() => setDetailOrder(null)}
                                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-6 overflow-y-auto space-y-5">
                                {/* Customer & Address */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                            Cliente
                                        </p>
                                        <p className="font-semibold text-sm text-slate-900">
                                            {detailOrder.customer?.name || 'Cliente avulso'}
                                        </p>
                                        {detailOrder.customer?.phone && (
                                            <p className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                                {detailOrder.customer.phone}
                                            </p>
                                        )}
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                                            Pagamento
                                        </p>
                                        <p className="font-semibold text-sm text-slate-900 flex items-center gap-1.5">
                                            <CreditCard className="w-4 h-4 text-slate-500" />
                                            {formatPaymentLabel(detailOrder.payment_method)}
                                        </p>
                                        {(detailOrder.driver?.name || detailOrder.driver_name) && (
                                            <p className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                                                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                                                Entregador: {detailOrder.driver?.name ?? detailOrder.driver_name}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {(detailOrder.delivery_address || detailOrder.delivery_neighborhood) && (
                                    <div className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-200/60 flex items-start gap-2.5">
                                        <MapPin className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
                                        <div className="text-sm text-slate-800">
                                            <p className="font-medium">{detailOrder.delivery_address}</p>
                                            {detailOrder.delivery_neighborhood && (
                                                <p className="text-xs text-slate-600 mt-0.5">
                                                    Bairro: {detailOrder.delivery_neighborhood}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {detailOrder.notes && (
                                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200/70 flex items-start gap-2.5">
                                        <FileText className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                                        <div className="text-xs text-amber-900">
                                            <span className="font-bold block mb-0.5">Observações:</span>
                                            {detailOrder.notes}
                                        </div>
                                    </div>
                                )}

                                {/* Items */}
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                                        Itens do Pedido ({detailOrder.items.length})
                                    </p>
                                    <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                                        {detailOrder.items.map((item) => (
                                            <div key={item.id} className="p-3 bg-white flex justify-between gap-3">
                                                <div>
                                                    <p className="text-sm font-semibold text-slate-800">
                                                        {item.quantity}x {item.product_name}
                                                    </p>
                                                    {item.complements && item.complements.length > 0 && (
                                                        <ul className="mt-1 space-y-0.5 text-xs text-slate-500 pl-3 border-l-2 border-slate-200">
                                                            {item.complements.map((comp, idx) => (
                                                                <li key={idx}>
                                                                    + {comp.name}
                                                                    {comp.price ? ` (${formatBRL(comp.price)})` : ''}
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                </div>
                                                <span className="text-sm font-bold text-slate-900 whitespace-nowrap">
                                                    {formatBRL(item.total_price)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Totals */}
                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-sm">
                                    {Number(detailOrder.delivery_fee || 0) > 0 && (
                                        <div className="flex justify-between text-slate-600">
                                            <span>Taxa de entrega</span>
                                            <span>{formatBRL(Number(detailOrder.delivery_fee || 0))}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
                                        <span>Total</span>
                                        <span>{formatBRL(detailOrder.total)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAutoKitchenOrderId(null);
                                            setPrintOrder(detailOrder);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition"
                                    >
                                        <Printer className="w-4 h-4" />
                                        Imprimir
                                    </button>
                                    {allowedTransitions(detailOrder.status).includes('cancelled') && (
                                        <button
                                            type="button"
                                            onClick={() => requestStatusChange(detailOrder, 'cancelled')}
                                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white bg-[var(--brand-primary)] border border-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] transition"
                                        >
                                            <XCircle className="w-4 h-4" />
                                            Cancelar
                                        </button>
                                    )}
                                </div>

                                {nextAction(detailOrder.status) && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            requestStatusChange(
                                                detailOrder,
                                                nextAction(detailOrder.status)!.status
                                            )
                                        }
                                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition ${
                                            nextAction(detailOrder.status)!.color
                                        }`}
                                    >
                                        <CheckCircle2 className="w-4 h-4" />
                                        {nextAction(detailOrder.status)!.label} Pedido
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Confirmation Modal for Status Change */}
            <AnimatePresence>
                {confirmTransition && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                        onClick={() => setConfirmTransition(null)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                            transition={{ duration: 0.16 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4"
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <CheckCircle2 className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Confirmar atualização</h3>
                                    <p className="text-xs text-slate-500">
                                        Pedido #{confirmTransition.order.code} •{' '}
                                        {confirmTransition.order.customer?.name || 'Cliente avulso'}
                                    </p>
                                </div>
                            </div>

                            <p className="text-sm text-slate-600">
                                Deseja mover este pedido para{' '}
                                <strong className="text-slate-900">
                                    {getColumnMeta(confirmTransition.targetStatus).label}
                                </strong>
                                ?
                            </p>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setConfirmTransition(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                                >
                                    Voltar
                                </button>
                                <button
                                    type="button"
                                    disabled={updatingId === confirmTransition.order.id}
                                    onClick={() =>
                                        executeStatusUpdate(
                                            confirmTransition.order.id,
                                            confirmTransition.targetStatus
                                        )
                                    }
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] shadow-sm transition disabled:opacity-50"
                                >
                                    {updatingId === confirmTransition.order.id ? 'Atualizando...' : 'Confirmar'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Cancel Confirmation Modal */}
            <AnimatePresence>
                {cancellingOrder && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
                        onClick={() => setCancellingOrder(null)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.94, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94, y: 10 }}
                            transition={{ duration: 0.16 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4"
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                                    <AlertTriangle className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        Cancelar Pedido #{cancellingOrder.code}
                                    </h3>
                                    <p className="text-xs text-slate-500">Esta ação não pode ser desfeita.</p>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Motivo do cancelamento (opcional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={cancelReason}
                                    onChange={(e) => setCancelReason(e.target.value)}
                                    placeholder="Ex: Cliente solicitou cancelamento, item em falta..."
                                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCancellingOrder(null);
                                        setCancelReason('');
                                    }}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
                                >
                                    Voltar
                                </button>
                                <button
                                    type="button"
                                    disabled={updatingId === cancellingOrder.id}
                                    onClick={() =>
                                        executeStatusUpdate(
                                            cancellingOrder.id,
                                            'cancelled',
                                            cancelReason.trim() || null
                                        )
                                    }
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] shadow-sm transition disabled:opacity-50"
                                >
                                    {updatingId === cancellingOrder.id ? 'Cancelando...' : 'Confirmar Cancelamento'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Print Modal */}
            <OrderPrintModal
                open={!!printOrder}
                order={printOrder}
                onClose={() => {
                    setPrintOrder(null);
                    setAutoKitchenOrderId(null);
                }}
                title="Imprimir Pedido"
                autoGenerateKitchenSlip={autoKitchenOrderId !== null && autoKitchenOrderId === printOrder?.id}
                printerRole="delivery"
            />
        </AppLayout>
    );
}
