import React from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { Eye, ArrowLeft, Phone, MapPin, ShoppingCart, Clock, TrendingUp, Users, Star } from 'lucide-react';

interface Customer {
    id: number;
    name: string;
    first_name?: string | null;
    last_name?: string | null;
    phone?: string | null;
    email?: string | null;
    document?: string | null;
    address?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    segment: string;
    loyalty_points: number;
    total_spent: number;
    orders_count: number;
    addresses: any[];
    order_history: any[];
    crm_insights: any;
    is_active: boolean;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const fmtDate = (value: string | null | undefined) =>
    value ? new Date(value).toLocaleDateString('pt-BR') : '—';

export default function CrmShow({ customer }: { customer: Customer }) {
    const primary = 'var(--brand-primary)';
    const insights = customer.crm_insights || {};

    return (
        <AppLayout title={`Cliente: ${customer.name} - CRM`}>
            <Head title={`${customer.name} - CoelhoPDV`} />

            <div className="flex flex-1 flex-col gap-5">
                {/* Cabeçalho */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl font-bold text-blue-700">
                                {(customer.first_name || customer.name).slice(0, 1)}{(customer.last_name || '').slice(0, 1)}
                            </div>
                            <div>
                                <h1 className="text-xl font-bold text-slate-900">{customer.name}</h1>
                                <p className="text-sm text-slate-500 flex items-center gap-2">
                                    <Phone className="w-3.5 h-3.5" /> {customer.phone || 'Sem telefone cadastrado'}
                                </p>
                                {customer.email && (
                                    <p className="text-sm text-slate-500 flex items-center gap-2 mt-1">{customer.email}</p>
                                )}
                                {customer.document && (
                                    <p className="text-sm text-slate-500 flex items-center gap-2 mt-1">{customer.document}</p>
                                )}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${customer.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                {customer.is_active ? 'Ativo' : 'Inativo'}
                            </span>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200`}>
                                {customer.segment.charAt(0).toUpperCase() + customer.segment.slice(1)}
                            </span>
                            <a
                                href={`/crm/clientes/${customer.id}/editar`}
                                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Editar
                            </a>
                        </div>
                    </div>
                </div>

                {/* Métricas principais */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                        ['Compras realizadas', customer.orders_count, `${insights.completed_orders || 0} concluídas`],
                        ['Total gasto', formatBRL(customer.total_spent), `Ticket médio: ${formatBRL(insights.average_ticket || 0)}`],
                        ['Pontos fidelidade', customer.loyalty_points, `1 ponto por real gasto`],
                        ['Última compra', fmtDate(insights.last_purchase_at), insights.last_purchase_total > 0 ? formatBRL(insights.last_purchase_total) : '—'],
                    ].map(([label, value, sub], idx) => (
                        <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{label}</p>
                            <p className="mt-1 text-lg font-extrabold text-slate-900">{value}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{sub}</p>
                        </div>
                    ))}
                </div>

                <div className="grid gap-5 md:grid-cols-3">
                    {/* Coluna esquerda: histórico + insights */}
                    <div className="md:col-span-2 space-y-5">
                        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-slate-400" /> Histórico de pedidos
                                </h2>
                                <a href="/crm" className="text-xs font-semibold text-blue-600 hover:underline">Voltar à lista</a>
                            </div>
                            {customer.order_history.length === 0 ? (
                                <div className="text-center py-8 text-slate-400 text-sm">
                                    Nenhum pedido vinculado a este cliente ainda.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {customer.order_history.map((order) => (
                                        <div key={order.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white/50 p-3 text-xs">
                                            <div className="flex-1 min-w-0">
                                                <p className="font-bold text-slate-800 truncate">{order.code}</p>
                                                <p className="text-slate-500 text-[11px]">
                                                    {order.channel === 'delivery' ? 'Delivery' : 'Balcão'} ·
                                                    {new Date(order.created_at).toLocaleString('pt-BR')} ·
                                                    {order.status}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-bold text-slate-900">{formatBRL(order.total)}</p>
                                                {order.discount > 0 && (
                                                    <p className="text-[10px] text-slate-400">Desconto {formatBRL(order.discount)}</p>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>

                        {/* Insights automáticos */}
                        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                            <h2 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                                <TrendingUp className="w-4 h-4 text-slate-400" /> Perfil de consumo (calculado automaticamente)
                            </h2>
                            <p className="text-[11px] text-slate-400 mb-4">
                                Esses dados são obtidos automaticamente a partir das vendas registradas para este cliente — não é necessário preencher nada manualmente.
                            </p>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    ['Dias mais frequentes', insights.preferred_weekdays || []],
                                    ['Horários mais frequentes', insights.preferred_hours || []],
                                    ['Produtos mais comprados', insights.top_products || []],
                                    ['Categorias mais compradas', insights.top_categories || []],
                                ].map(([title, items]) => (
                                    <div key={title} className="rounded-xl border border-slate-200 bg-white p-3">
                                        <p className="text-[10px] font-semibold text-slate-500 mb-2">{title}</p>
                                        <ul className="space-y-1">
                                            {(items as any[]).length === 0 ? (
                                                <p className="text-[10px] text-slate-400">Sem dados suficientes</p>
                                            ) : (
                                                (items as any[]).map((item) => (
                                                    <li key={item.label} className="flex justify-between gap-2 text-[11px] text-slate-600">
                                                        <span>{item.label}</span>
                                                        <span className="font-bold">{item.count}x</span>
                                                    </li>
                                                ))
                                            )}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-600">
                                <div className="flex justify-between">
                                    <span>Primeira compra</span>
                                    <span className="font-semibold">{fmtDate(insights.first_purchase_at)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Intervalo médio entre compras</span>
                                    <span className="font-semibold">
                                        {insights.average_days_between_purchases === null ? '—' : `${insights.average_days_between_purchases} dias`}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Descontos totais recebidos</span>
                                    <span className="font-semibold">{formatBRL(insights.discounts_received || 0)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Pedidos no balcão</span>
                                    <span className="font-semibold">{insights.counter_orders || 0}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Pedidos delivery</span>
                                    <span className="font-semibold">{insights.delivery_orders || 0}</span>
                                </div>
                            </div>
                        </section>
                    </div>

                    {/* Coluna direita: endereços + ações rápidas */}
                    <div className="space-y-5">
                        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                            <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-slate-400" /> Endereços de entrega
                            </h2>
                            {(!customer.addresses || customer.addresses.length === 0) && (!customer.address || !customer.street) ? (
                                <div className="text-center py-6 text-slate-400 text-sm">
                                    Nenhum endereço cadastrado.<br />
                                    Adicione um endereço na edição do cliente para facilitar deliveries.
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {customer.addresses && customer.addresses.length > 0 ? (
                                        customer.addresses.map((address: any) => (
                                            <div key={address.id} className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                                                <p className="font-bold text-slate-800 flex items-center gap-1">
                                                    {address.label}
                                                    {address.is_primary && <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">· Principal</span>}
                                                </p>
                                                <p className="text-slate-600 text-[11px] leading-relaxed">
                                                    {address.street}, {address.number}{address.complement ? `, ${address.complement}` : ''} —
                                                    {address.neighborhood}, {address.city}/{address.state} · {address.postal_code}
                                                </p>
                                                {address.recipient_name && (
                                                    <p className="text-slate-500 text-[10px] mt-1">Recebe: {address.recipient_name}</p>
                                                )}
                                            </div>
                                        ))
                                    ) : (
                                        <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
                                            <p className="font-bold text-slate-800">Endereço principal</p>
                                            <p className="text-slate-600 text-[11px] leading-relaxed">
                                                {customer.address}
                                                {customer.neighborhood ? ` - ${customer.neighborhood}` : ''}
                                                {customer.city ? `, ${customer.city}` : ''}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </section>

                        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                            <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                                <Users className="w-4 h-4 text-slate-400" /> Programa de fidelidade
                            </h2>
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-sm text-slate-600">Pontos acumulados</span>
                                    <span className="text-lg font-bold text-slate-900">{customer.loyalty_points}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-slate-500">
                                    <span>Segmento atual</span>
                                    <span className="font-semibold capitalize">{customer.segment}</span>
                                </div>
                                <p className="text-[11px] text-slate-400">
                                    Os pontos e o segmento são atualizados automaticamente conforme o cliente realiza compras.
                                </p>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
