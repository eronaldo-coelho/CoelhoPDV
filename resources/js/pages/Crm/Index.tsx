import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import Modal from '../../components/Modal';
import {
    AlertTriangle,
    Users,
    Plus,
    Search,
    Phone,
    MapPin,
    Edit3,
    MessageCircle,
    Award,
    LayoutGrid,
    List,
    X,
    ArrowUpRight,
    FileText,
    Loader2,
    Trash2,
    Download,
    FileSpreadsheet,
    Upload,
} from 'lucide-react';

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
    is_active: boolean;
    segment: string;
    loyalty_points: number;
    total_spent: number;
    orders_count: number;
}

interface CrmSummary {
    total: number;
    active: number;
    totalLtv: number;
    totalPoints: number;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const buildWhatsAppLink = (phone?: string | null) => {
    if (!phone) return null;
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) return null;
    const withCountry = digits.startsWith('55') ? digits : `55${digits}`;
    return `https://wa.me/${withCountry}`;
};

const getInitials = (c: Customer) => {
    if (c.first_name || c.last_name) {
        return `${(c.first_name || '').slice(0, 1)}${(c.last_name || '').slice(0, 1)}`.toUpperCase();
    }
    return (c.name || 'CL')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((n) => n[0])
        .join('')
        .toUpperCase();
};

export default function CrmIndex({
    customers = [],
    summary,
}: {
    customers: Customer[];
    summary: CrmSummary;
}) {
    const primary = 'var(--brand-primary)';

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [segmentFilter, setSegmentFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<'spent' | 'orders' | 'points' | 'name'>('spent');
    const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
    const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
    const [deletingCustomer, setDeletingCustomer] = useState(false);
    const [importingCustomers, setImportingCustomers] = useState(false);

    const importCustomers = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;

        router.post('/crm/clientes/importar', { file }, {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => setImportingCustomers(true),
            onFinish: () => setImportingCustomers(false),
        });
    };

    const deleteCustomer = () => {
        if (!customerToDelete || deletingCustomer) return;

        setDeletingCustomer(true);
        router.delete(`/crm/customers/${customerToDelete.id}`, {
            preserveScroll: true,
            onSuccess: () => setCustomerToDelete(null),
            onFinish: () => setDeletingCustomer(false),
        });
    };

    const safeSummary = {
        total: summary?.total ?? customers.length,
        active: summary?.active ?? customers.filter((c) => c.is_active).length,
        totalLtv: summary?.totalLtv ?? 0,
        totalPoints: summary?.totalPoints ?? 0,
    };

    const segments = useMemo(() => {
        const set = new Set<string>();
        customers.forEach((c) => {
            if (c.segment) set.add(c.segment);
        });
        return Array.from(set);
    }, [customers]);

    const filteredAndSorted = useMemo(() => {
        const q = search.trim().toLowerCase();
        const digitsQ = q.replace(/\D/g, '');

        const list = customers.filter((c) => {
            if (statusFilter === 'active' && !c.is_active) return false;
            if (statusFilter === 'inactive' && c.is_active) return false;
            if (segmentFilter !== 'all' && c.segment !== segmentFilter) return false;

            if (!q) return true;
            const matchName = c.name.toLowerCase().includes(q);
            const matchEmail = (c.email || '').toLowerCase().includes(q);
            const matchNeighborhood = (c.neighborhood || '').toLowerCase().includes(q);
            const matchPhone =
                (c.phone || '').toLowerCase().includes(q) ||
                (digitsQ.length >= 3 && (c.phone || '').replace(/\D/g, '').includes(digitsQ));
            const matchDoc =
                (c.document || '').toLowerCase().includes(q) ||
                (digitsQ.length >= 3 && (c.document || '').replace(/\D/g, '').includes(digitsQ));

            return matchName || matchEmail || matchNeighborhood || matchPhone || matchDoc;
        });

        return [...list].sort((a, b) => {
            if (sortBy === 'spent') return (b.total_spent || 0) - (a.total_spent || 0);
            if (sortBy === 'orders') return (b.orders_count || 0) - (a.orders_count || 0);
            if (sortBy === 'points') return (b.loyalty_points || 0) - (a.loyalty_points || 0);
            return a.name.localeCompare(b.name, 'pt-BR');
        });
    }, [customers, search, statusFilter, segmentFilter, sortBy]);

    return (
        <AppLayout title="Clientes (CRM)">
            <Head title="Clientes - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5">
                {/* KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Total de Clientes
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                            {safeSummary.total}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Clientes Ativos
                        </p>
                        <div className="mt-2 flex items-baseline gap-2">
                            <p className="text-2xl font-extrabold text-emerald-600 tabular-nums">
                                {safeSummary.active}
                            </p>
                            {safeSummary.total > 0 && (
                                <span className="text-xs text-slate-400 tabular-nums">
                                    ({Math.round((safeSummary.active / safeSummary.total) * 100)}%)
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Vendas Atribuídas
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                            {formatBRL(safeSummary.totalLtv)}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                            Pontos Acumulados
                        </p>
                        <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                            {safeSummary.totalPoints.toLocaleString('pt-BR')}
                        </p>
                    </div>
                </div>

                {/* Barra de Busca, Filtros e Ações */}
                <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/90 space-y-3">
                    <div className="flex flex-col md:flex-row gap-3 justify-between">
                        <div className="relative flex-1 max-w-lg">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar por nome, WhatsApp, CPF, bairro ou e-mail..."
                                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none text-sm text-slate-900"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    aria-label="Limpar busca"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={sortBy}
                                onChange={(e) =>
                                    setSortBy(e.target.value as 'spent' | 'orders' | 'points' | 'name')
                                }
                                aria-label="Ordenar clientes"
                                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-700 outline-none focus:border-blue-600 cursor-pointer"
                            >
                                <option value="spent">Ordenar: Maior gasto</option>
                                <option value="orders">Ordenar: Mais compras</option>
                                <option value="points">Ordenar: Mais pontos</option>
                                <option value="name">Ordenar: Nome (A-Z)</option>
                            </select>

                            <div className="hidden sm:inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('cards')}
                                    title="Visualização em cards"
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                        viewMode === 'cards'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    <LayoutGrid className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('table')}
                                    title="Visualização em tabela"
                                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                        viewMode === 'table'
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    <List className="w-4 h-4" />
                                </button>
                            </div>

                            <Link
                                href="/crm/recuperacao"
                                className="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 hover:bg-emerald-100 transition-all"
                            >
                                <MessageCircle className="w-4 h-4" />
                                <span>Recuperar Clientes</span>
                            </Link>
                            <a
                                href="/crm/clientes/modelo.csv"
                                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-all"
                            >
                                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                                <span>Modelo CSV</span>
                            </a>
                            <a
                                href="/crm/clientes/exportar.csv"
                                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-all"
                            >
                                <Download className="w-4 h-4 text-blue-600" />
                                <span>Exportar</span>
                            </a>
                            <label className={`px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-all cursor-pointer ${importingCustomers ? 'opacity-60 pointer-events-none' : ''}`}>
                                <Upload className="w-4 h-4 text-violet-600" />
                                <span>{importingCustomers ? 'Importando…' : 'Importar CSV'}</span>
                                <input type="file" accept=".csv,text/csv,text/plain" onChange={importCustomers} className="sr-only" disabled={importingCustomers} />
                            </label>
                            <Link
                                href="/crm/clientes/criar"
                                style={{ backgroundColor: primary }}
                                className="px-4 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Novo Cliente</span>
                            </Link>
                        </div>
                    </div>

                    {/* Filtros rápidos de Status e Segmento */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-1.5">
                            {[
                                { id: 'all', label: 'Todos' },
                                { id: 'active', label: 'Ativos' },
                                { id: 'inactive', label: 'Inativos' },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() =>
                                        setStatusFilter(tab.id as 'all' | 'active' | 'inactive')
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                        statusFilter === tab.id
                                            ? 'bg-slate-900 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}

                            {segments.length > 0 && (
                                <>
                                    <span className="h-4 w-px bg-slate-200 mx-1" />
                                    <button
                                        type="button"
                                        onClick={() => setSegmentFilter('all')}
                                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                            segmentFilter === 'all'
                                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                : 'text-slate-500 hover:bg-slate-100'
                                        }`}
                                    >
                                        Todos os perfis
                                    </button>
                                    {segments.map((seg) => (
                                        <button
                                            key={seg}
                                            type="button"
                                            onClick={() => setSegmentFilter(seg)}
                                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                                segmentFilter === seg
                                                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                    : 'text-slate-500 hover:bg-slate-100'
                                            }`}
                                        >
                                            {seg}
                                        </button>
                                    ))}
                                </>
                            )}
                        </div>

                        <span className="text-xs text-slate-400 tabular-nums">
                            Exibindo {filteredAndSorted.length} de {customers.length}
                        </span>
                    </div>
                </div>

                {/* Estado Vazio */}
                {filteredAndSorted.length === 0 ? (
                    <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/90 shadow-xs">
                        <Users className="w-11 h-11 text-slate-300 mx-auto mb-3" />
                        <h3 className="font-bold text-slate-800 text-base">
                            Nenhum cliente encontrado
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                            {customers.length === 0
                                ? 'Cadastre seus clientes para agilizar vendas no PDV e entregas no Delivery.'
                                : 'Tente ajustar a busca ou limpar os filtros selecionados.'}
                        </p>
                    </div>
                ) : viewMode === 'table' ? (
                    /* Visualização em Tabela (para bases maiores) */
                    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs lg:flex-1">
                        <div className="overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                        <th className="py-3 px-5">Cliente</th>
                                        <th className="py-3 px-4">Contato</th>
                                        <th className="py-3 px-4">Perfil</th>
                                        <th className="py-3 px-4 text-right">Compras</th>
                                        <th className="py-3 px-4 text-right">Pontos</th>
                                        <th className="py-3 px-4 text-right">Total Gasto</th>
                                        <th className="py-3 px-5 text-right">Ações</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {filteredAndSorted.map((c) => {
                                        const waLink = buildWhatsAppLink(c.phone);
                                        return (
                                            <tr
                                                key={c.id}
                                                className="hover:bg-slate-50/80 transition-colors"
                                            >
                                                <td className="py-3.5 px-5">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            style={{
                                                                backgroundColor: `${primary}14`,
                                                                color: primary,
                                                            }}
                                                            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0"
                                                        >
                                                            {getInitials(c)}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <Link
                                                                href={`/crm/clientes/${c.id}`}
                                                                className="font-bold text-slate-900 hover:underline block truncate"
                                                            >
                                                                {c.name}
                                                            </Link>
                                                            {c.neighborhood && (
                                                                <span className="text-xs text-slate-400 block truncate">
                                                                    {c.neighborhood}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 text-xs text-slate-600">
                                                    <div>{c.phone || '—'}</div>
                                                    {c.document && (
                                                        <div className="text-slate-400 font-mono">
                                                            {c.document}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3.5 px-4">
                                                    <div className="flex items-center gap-1.5">
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                                                c.is_active
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-slate-100 text-slate-500'
                                                            }`}
                                                        >
                                                            {c.is_active ? 'Ativo' : 'Inativo'}
                                                        </span>
                                                        {c.segment && (
                                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold">
                                                                {c.segment}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-semibold text-slate-700 tabular-nums">
                                                    {c.orders_count}
                                                </td>
                                                <td className="py-3.5 px-4 text-right text-xs font-semibold text-amber-700 tabular-nums">
                                                    {c.loyalty_points} pts
                                                </td>
                                                <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 tabular-nums">
                                                    {formatBRL(c.total_spent)}
                                                </td>
                                                <td className="py-3.5 px-5 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        {waLink && (
                                                            <a
                                                                href={waLink}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                title="Chamar no WhatsApp"
                                                                className="p-2 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                                                            >
                                                                <MessageCircle className="w-4 h-4" />
                                                            </a>
                                                        )}
                                                        <Link
                                                            href={`/crm/clientes/${c.id}`}
                                                            title="Abrir perfil"
                                                            className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                                                        >
                                                            <Edit3 className="w-4 h-4" />
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => setCustomerToDelete(c)}
                                                            title={`Excluir ${c.name}`}
                                                            aria-label={`Excluir ${c.name}`}
                                                            className="rounded-lg bg-rose-50 p-2 text-rose-600 transition-colors hover:bg-rose-100 hover:text-rose-700"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    /* Visualização em Cards */
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredAndSorted.map((c) => {
                            const waLink = buildWhatsAppLink(c.phone);
                            const ticketMedio =
                                c.orders_count > 0 ? c.total_spent / c.orders_count : 0;

                            return (
                                <div
                                    key={c.id}
                                    className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 flex flex-col justify-between space-y-4 hover:border-slate-300 transition-colors"
                                >
                                    <div className="space-y-3">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex min-w-0 items-start gap-3">
                                                <div
                                                    style={{
                                                        backgroundColor: `${primary}14`,
                                                        color: primary,
                                                    }}
                                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold"
                                                >
                                                    {getInitials(c)}
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="font-bold text-slate-900 text-base truncate">
                                                        {c.name}
                                                    </h3>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                        <span
                                                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                                c.is_active
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-slate-100 text-slate-500'
                                                            }`}
                                                        >
                                                            {c.is_active ? 'Ativo' : 'Inativo'}
                                                        </span>
                                                        {c.segment && (
                                                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                                                {c.segment}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                                {waLink && (
                                                    <a
                                                        href={waLink}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        title="Chamar no WhatsApp"
                                                        className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 transition-colors"
                                                    >
                                                        <MessageCircle className="w-4 h-4" />
                                                    </a>
                                                )}
                                                <Link
                                                    href={`/crm/clientes/${c.id}`}
                                                    title="Editar cliente"
                                                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => setCustomerToDelete(c)}
                                                    title={`Excluir ${c.name}`}
                                                    aria-label={`Excluir ${c.name}`}
                                                    className="rounded-xl bg-rose-50 p-2 text-rose-600 transition-colors hover:bg-rose-100 hover:text-rose-700"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Contatos e Endereço */}
                                        <div className="space-y-1.5 text-xs text-slate-600">
                                            {c.phone && (
                                                <p className="flex items-center gap-1.5">
                                                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    <span className="font-medium">{c.phone}</span>
                                                </p>
                                            )}
                                            {c.document && (
                                                <p className="flex items-center gap-1.5 font-mono text-slate-500">
                                                    <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                    <span>{c.document}</span>
                                                </p>
                                            )}
                                            {c.address && (
                                                <p className="flex items-start gap-1.5 text-slate-500">
                                                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                                    <span className="line-clamp-2">
                                                        {c.address}
                                                        {c.neighborhood ? ` — ${c.neighborhood}` : ''}
                                                    </span>
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Métricas do Cliente */}
                                    <div className="space-y-3 pt-3 border-t border-slate-100">
                                        <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2.5">
                                            <div>
                                                <span className="text-[10px] font-semibold text-slate-400 block">
                                                    Compras
                                                </span>
                                                <span className="text-xs font-extrabold text-slate-800 tabular-nums">
                                                    {c.orders_count}
                                                </span>
                                            </div>
                                            <div className="border-x border-slate-200/80">
                                                <span className="text-[10px] font-semibold text-slate-400 block">
                                                    Pontos
                                                </span>
                                                <span className="text-xs font-extrabold text-amber-600 tabular-nums inline-flex items-center gap-0.5">
                                                    <Award className="w-3 h-3" />
                                                    {c.loyalty_points}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-semibold text-slate-400 block">
                                                    Total
                                                </span>
                                                <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                                                    {formatBRL(c.total_spent)}
                                                </span>
                                            </div>
                                        </div>

                                        <Link
                                            href={`/crm/clientes/${c.id}`}
                                            className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-200/70 py-2 text-xs font-bold text-slate-700 transition-colors"
                                        >
                                            <span>Ver perfil e histórico</span>
                                            {ticketMedio > 0 && (
                                                <span className="text-slate-400 font-normal tabular-nums">
                                                    (ticket {formatBRL(ticketMedio)})
                                                </span>
                                            )}
                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                        </Link>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <Modal
                open={!!customerToDelete}
                onClose={() => {
                    if (!deletingCustomer) setCustomerToDelete(null);
                }}
                title="Excluir cliente"
                subtitle="Confirme a remoção deste cadastro"
                maxWidth="md"
            >
                {customerToDelete && (
                    <div className="space-y-5">
                        <div className="flex flex-col items-center rounded-2xl border border-rose-500/20 bg-rose-500/5 px-5 py-6 text-center">
                            <div className="mb-4 grid h-16 w-16 place-items-center rounded-full border-4 border-rose-500/15 bg-rose-500/10 text-rose-400">
                                <AlertTriangle className="h-8 w-8" />
                            </div>
                            <p className="text-sm font-semibold text-white">
                                Deseja realmente excluir <span className="text-rose-300">{customerToDelete.name}</span>?
                            </p>
                            <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-400">
                                O cadastro será removido. O histórico de compras será mantido sem vínculo com este cliente.
                            </p>
                        </div>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={deletingCustomer}
                                onClick={() => setCustomerToDelete(null)}
                                className="flex-1 rounded-xl border border-white/10 bg-slate-800 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={deletingCustomer}
                                onClick={deleteCustomer}
                                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white transition hover:bg-rose-500 disabled:cursor-wait disabled:opacity-60"
                            >
                                {deletingCustomer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                {deletingCustomer ? 'Excluindo...' : 'Excluir cliente'}
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </AppLayout>
    );
}