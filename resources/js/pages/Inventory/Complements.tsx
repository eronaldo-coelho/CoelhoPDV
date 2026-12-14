import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    ArrowLeft,
    Layers,
    Plus,
    Trash2,
    Edit2,
    CheckCircle2,
    Search,
    X,
    PauseCircle,
} from 'lucide-react';

interface ComplementItem {
    id?: number;
    product_id?: number | null;
    name: string;
    description?: string;
    image_url?: string | null;
    price: number;
    is_active: boolean;
}

interface ComplementGroup {
    id: number;
    name: string;
    description?: string | null;
    is_required: boolean;
    min_choices: number;
    max_choices: number;
    is_active: boolean;
    products_count?: number;
    complements: ComplementItem[];
}

interface PageProps {
    groups: ComplementGroup[];
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function ComplementsIndex({ groups = [] }: PageProps) {
    const primary = 'var(--brand-primary)';

    const [search, setSearch] = useState('');
    const [requirementFilter, setRequirementFilter] = useState<'all' | 'required' | 'optional'>(
        'all'
    );
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const filteredGroups = useMemo(() => {
        const q = search.trim().toLowerCase();
        return groups.filter((group) => {
            if (requirementFilter === 'required' && !group.is_required) return false;
            if (requirementFilter === 'optional' && group.is_required) return false;
            if (!q) return true;

            const matchGroup =
                group.name.toLowerCase().includes(q) ||
                (group.description || '').toLowerCase().includes(q);
            const matchItem = group.complements?.some((item) =>
                item.name.toLowerCase().includes(q)
            );
            return matchGroup || matchItem;
        });
    }, [groups, search, requirementFilter]);

    const handleConfirmDelete = (groupId: number) => {
        if (deletingId) return;
        setDeletingId(groupId);
        router.delete(`/estoque/complementos/${groupId}`, {
            preserveScroll: true,
            onSuccess: () => setConfirmDeleteId(null),
            onFinish: () => setDeletingId(null),
        });
    };

    return (
        <AppLayout title="Grupos de Complementos">
            <Head title="Complementos - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5">
                {/* Cabeçalho */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/estoque"
                            aria-label="Voltar ao estoque"
                            className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                    </div>

                    <Link
                        href="/estoque/complementos/criar"
                        style={{ backgroundColor: primary }}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95 active:scale-[0.99] transition-all shrink-0"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Novo Grupo</span>
                    </Link>
                </div>

                {/* Barra de Busca e Filtros */}
                {groups.length > 0 && (
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Buscar grupo ou nome do adicional..."
                                className="w-full pl-10 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none text-sm text-slate-900"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch('')}
                                    aria-label="Limpar busca"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-1.5">
                            {[
                                { id: 'all', label: `Todos (${groups.length})` },
                                {
                                    id: 'required',
                                    label: `Obrigatórios (${groups.filter((g) => g.is_required).length})`,
                                },
                                {
                                    id: 'optional',
                                    label: `Opcionais (${groups.filter((g) => !g.is_required).length})`,
                                },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() =>
                                        setRequirementFilter(
                                            tab.id as 'all' | 'required' | 'optional'
                                        )
                                    }
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                                        requirementFilter === tab.id
                                            ? 'bg-slate-900 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Estado Vazio */}
                {groups.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center space-y-3 shadow-xs">
                        <Layers className="w-11 h-11 text-slate-300 mx-auto" />
                        <h2 className="text-base font-bold text-slate-800">
                            Nenhum grupo de complementos cadastrado
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                            Complementos são opcionais ou adicionais que o cliente escolhe ao pedir um produto (ex.: Bacon extra, Borda recheada, Ponto da carne).
                        </p>
                        <div className="pt-1">
                            <Link
                                href="/estoque/complementos/criar"
                                style={{ backgroundColor: primary }}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Criar Primeiro Grupo</span>
                            </Link>
                        </div>
                    </div>
                ) : filteredGroups.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-2 shadow-xs">
                        <p className="text-sm font-bold text-slate-700">
                            Nenhum grupo encontrado para o filtro atual
                        </p>
                        <p className="text-xs text-slate-500">
                            Limpe a busca ou altere o filtro acima para visualizar os grupos.
                        </p>
                    </div>
                ) : (
                    /* Grid de Grupos */
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredGroups.map((group) => {
                            const isConfirming = confirmDeleteId === group.id;
                            const isDeleting = deletingId === group.id;

                            return (
                                <div
                                    key={group.id}
                                    className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 transition-colors ${
                                        group.is_active
                                            ? 'border-slate-200/90 hover:border-slate-300'
                                            : 'border-slate-200 bg-slate-50/60 opacity-80'
                                    }`}
                                >
                                    <div>
                                        {/* Topo do Card */}
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="text-base font-extrabold text-slate-900 truncate">
                                                        {group.name}
                                                    </h3>
                                                    {!group.is_active && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700 shrink-0">
                                                            <PauseCircle className="w-3 h-3" />
                                                            Pausado
                                                        </span>
                                                    )}
                                                </div>
                                                {group.description && (
                                                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                                                        {group.description}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                                <Link
                                                    href={`/estoque/complementos/${group.id}/editar`}
                                                    className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                                                    title="Editar grupo"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setConfirmDeleteId(
                                                            isConfirming ? null : group.id
                                                        )
                                                    }
                                                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                                    title="Excluir grupo"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Confirmação inline de exclusão */}
                                        {isConfirming && (
                                            <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                                                <span className="text-xs font-semibold text-rose-800">
                                                    Excluir este grupo e seus itens?
                                                </span>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        disabled={isDeleting}
                                                        onClick={() =>
                                                            handleConfirmDelete(group.id)
                                                        }
                                                        className="action-delete px-2.5 py-1 rounded-lg text-xs cursor-pointer"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                        {isDeleting ? 'Excluindo...' : 'Excluir'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={isDeleting}
                                                        onClick={() => setConfirmDeleteId(null)}
                                                        className="action-cancel px-2.5 py-1 rounded-lg text-xs cursor-pointer"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                        Não
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Selos de Regra e Vínculos */}
                                        <div className="flex flex-wrap gap-1.5 mt-3 tabular-nums">
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                    group.is_required
                                                        ? 'bg-amber-100 text-amber-800'
                                                        : 'bg-slate-100 text-slate-600'
                                                }`}
                                            >
                                                {group.is_required ? 'Obrigatório' : 'Opcional'}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">
                                                Escolha: {group.min_choices} a {group.max_choices}
                                            </span>
                                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                                {group.products_count ?? 0} produto(s)
                                            </span>
                                        </div>

                                        {/* Lista de Complementos do Grupo */}
                                        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                                            {group.complements.length === 0 ? (
                                                <p className="text-xs text-slate-400 italic">
                                                    Nenhum item cadastrado neste grupo.
                                                </p>
                                            ) : (
                                                group.complements.map((item, i) => (
                                                    <div
                                                        key={item.id ?? i}
                                                        className={`flex items-center justify-between gap-2 text-sm ${
                                                            item.is_active === false
                                                                ? 'opacity-50 line-through'
                                                                : ''
                                                        }`}
                                                    >
                                                        <span className="text-slate-700 flex items-center gap-2 min-w-0">
                                                            {item.image_url ? (
                                                                <img
                                                                    src={item.image_url}
                                                                    alt={item.name}
                                                                    className="w-7 h-7 rounded-lg object-cover border border-slate-200 shrink-0"
                                                                />
                                                            ) : (
                                                                <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                                            )}
                                                            <span className="truncate font-medium">
                                                                {item.name}
                                                            </span>
                                                        </span>
                                                        <span className="font-bold text-slate-900 tabular-nums shrink-0 text-xs sm:text-sm">
                                                            {Number(item.price) > 0
                                                                ? `+ ${formatBRL(Number(item.price))}`
                                                                : 'Grátis'}
                                                        </span>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}