import React, { useEffect, useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Check, CheckCircle2, Clock3, MapPin, PackageCheck, Phone, RefreshCw, Search, Truck } from 'lucide-react';
import AppLayout from '../../components/AppLayout';

interface CourierOrder {
    id: number;
    code: string;
    status: 'ready_for_delivery' | 'out_for_delivery' | 'delivered';
    delivery_address?: string | null;
    delivery_neighborhood?: string | null;
    driver_name?: string | null;
    notes?: string | null;
    created_at: string;
    updated_at: string;
    customer?: { id: number; name: string; phone?: string | null } | null;
    driver?: { id: number; name: string; phone?: string | null } | null;
    items: { id: number; product_name: string; quantity: number }[];
}

interface Props {
    orders: CourierOrder[];
}

const ORDER_COLUMNS = [
    { status: 'ready_for_delivery', title: 'Prontos para entrega', icon: PackageCheck, headerClass: 'bg-emerald-50', titleClass: 'text-emerald-900', badgeClass: 'bg-emerald-600' },
    { status: 'out_for_delivery', title: 'Saiu para entrega', icon: Truck, headerClass: 'bg-indigo-50', titleClass: 'text-indigo-900', badgeClass: 'bg-indigo-600' },
    { status: 'delivered', title: 'Entregues hoje', icon: CheckCircle2, headerClass: 'bg-slate-100', titleClass: 'text-slate-800', badgeClass: 'bg-slate-600' },
] as const;

export default function Courier({ orders = [] }: Props) {
    const [search, setSearch] = useState('');
    const [updatingId, setUpdatingId] = useState<number | null>(null);

    useEffect(() => {
        const refresh = window.setInterval(() => router.reload({ only: ['orders'] }), 8000);
        return () => window.clearInterval(refresh);
    }, []);

    const visibleOrders = useMemo(() => {
        const query = search.trim().toLocaleLowerCase('pt-BR');
        if (!query) return orders;

        return orders.filter((order) => [
            order.code,
            order.customer?.name ?? '',
            order.customer?.phone ?? '',
            order.delivery_address ?? '',
            order.delivery_neighborhood ?? '',
            order.driver?.name ?? order.driver_name ?? '',
        ].some((value) => value.toLocaleLowerCase('pt-BR').includes(query)));
    }, [orders, search]);

    const updateStatus = (order: CourierOrder, status: 'out_for_delivery' | 'delivered') => {
        if (updatingId !== null) return;

        setUpdatingId(order.id);
        router.patch(`/delivery/orders/${order.id}/status`, { status }, {
            preserveScroll: true,
            onFinish: () => setUpdatingId(null),
        });
    };

    return (
        <AppLayout title="Painel do Entregador">
            <Head title="Painel do Entregador - CoelhoPDV" />

            <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col gap-4">
                <header className="flex shrink-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                            <Truck className="size-5" />
                        </span>
                        <div>
                            <h1 className="font-bold text-slate-900">Entregas</h1>
                            <p className="text-xs text-slate-500">Acompanhe os pedidos prontos e atualize cada entrega.</p>
                        </div>
                    </div>
                    <label className="relative w-full sm:max-w-sm">
                        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Buscar pedido, cliente ou endereço"
                            aria-label="Buscar pedidos de entrega"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-violet-500"
                        />
                    </label>
                </header>

                <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-3 lg:items-stretch">
                    {ORDER_COLUMNS.map((column) => {
                        const Icon = column.icon;
                        const columnOrders = visibleOrders.filter((order) => order.status === column.status);

                        return (
                            <section key={column.status} className="flex min-h-[220px] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/80 lg:min-h-0">
                                <header className={`flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 ${column.headerClass}`}>
                                    <h2 className={`flex items-center gap-2 text-sm font-bold ${column.titleClass}`}>
                                        <Icon className="size-4" />{column.title}
                                    </h2>
                                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold text-white ${column.badgeClass}`}>{columnOrders.length}</span>
                                </header>

                                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
                                    {columnOrders.length === 0 ? (
                                        <div className="flex min-h-40 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-white/70 px-4 text-center text-slate-400">
                                            <Icon className="size-7 opacity-50" />
                                            <p className="mt-2 text-xs font-medium">Nenhum pedido nesta etapa</p>
                                        </div>
                                    ) : columnOrders.map((order) => (
                                        <article key={order.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="font-bold text-slate-900">#{order.code}</h3>
                                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                                    <Clock3 className="size-3" />
                                                    {new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(order.created_at))}
                                                </span>
                                            </div>

                                            <div className="mt-3 space-y-2 text-sm">
                                                <div>
                                                    <p className="font-semibold text-slate-800">{order.customer?.name ?? 'Cliente avulso'}</p>
                                                    {order.customer?.phone && <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><Phone className="size-3" />{order.customer.phone}</p>}
                                                </div>
                                                {(order.delivery_address || order.delivery_neighborhood) && (
                                                    <p className="flex items-start gap-1.5 rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
                                                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-violet-600" />
                                                        <span>{order.delivery_address}{order.delivery_neighborhood ? ` · ${order.delivery_neighborhood}` : ''}</span>
                                                    </p>
                                                )}
                                                {(order.driver?.name || order.driver_name) && <p className="text-xs text-slate-500">Entregador: {order.driver?.name ?? order.driver_name}</p>}
                                                <ul className="space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-600">
                                                    {order.items.map((item) => <li key={item.id}>{item.quantity}× {item.product_name}</li>)}
                                                </ul>
                                                {order.notes && <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-800">Obs.: {order.notes}</p>}
                                            </div>

                                            {order.status === 'ready_for_delivery' && (
                                                <button
                                                    type="button"
                                                    disabled={updatingId === order.id}
                                                    onClick={() => updateStatus(order, 'out_for_delivery')}
                                                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
                                                >
                                                    <Truck className="size-4" />Saiu para entrega
                                                </button>
                                            )}
                                            {order.status === 'out_for_delivery' && (
                                                <button
                                                    type="button"
                                                    disabled={updatingId === order.id}
                                                    onClick={() => updateStatus(order, 'delivered')}
                                                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
                                                >
                                                    <Check className="size-4" />Marcar como entregue
                                                </button>
                                            )}
                                        </article>
                                    ))}
                                </div>
                            </section>
                        );
                    })}
                </div>
                <p className="shrink-0 text-center text-xs text-slate-400">Atualização automática a cada 8 segundos.</p>
            </div>
        </AppLayout>
    );
}
