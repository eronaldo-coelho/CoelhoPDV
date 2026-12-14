import React, { useState, useMemo } from 'react';
import { X, Check, AlertCircle } from 'lucide-react';

export interface ModalComplement {
    id: number;
    name: string;
    description?: string | null;
    image_url?: string | null;
    price: number;
    is_active?: boolean;
}

export interface ModalComplementGroup {
    id: number;
    name: string;
    description?: string | null;
    is_required: boolean;
    min_choices: number;
    max_choices: number;
    pivot?: {
        is_required?: boolean | null;
        min_choices?: number | null;
        max_choices?: number | null;
    };
    complements: ModalComplement[];
}

export interface ModalProduct {
    id: number;
    name: string;
    price: number;
    image_url?: string | null;
    complement_groups?: ModalComplementGroup[];
}

export interface SelectedComplementResult {
    id: number;
    name: string;
    price: number;
    group_name: string;
}

interface Props {
    product: ModalProduct;
    onClose: () => void;
    onConfirm: (selected: SelectedComplementResult[], totalUnitPrice: number) => void;
    primaryColor?: string;
}

export default function ProductComplementsModal({
    product,
    onClose,
    onConfirm,
    primaryColor = '#2563eb',
}: Props) {
    const groups = product.complement_groups || [];
    // Map: groupId -> array of selected complement IDs
    const [selections, setSelections] = useState<Record<number, number[]>>({});

    const getRules = (g: ModalComplementGroup) => {
        const isRequired = g.pivot?.is_required ?? g.is_required;
        const min = isRequired ? Math.max(1, g.pivot?.min_choices ?? g.min_choices) : (g.pivot?.min_choices ?? g.min_choices);
        const max = Math.max(min, g.pivot?.max_choices ?? g.max_choices);
        return { isRequired, min, max };
    };

    const toggleOption = (group: ModalComplementGroup, compId: number) => {
        const { max } = getRules(group);
        setSelections((prev) => {
            const current = prev[group.id] || [];
            const exists = current.includes(compId);

            if (exists) {
                return { ...prev, [group.id]: current.filter((id) => id !== compId) };
            }

            if (max === 1) {
                return { ...prev, [group.id]: [compId] };
            }

            if (current.length >= max) {
                return prev;
            }

            return { ...prev, [group.id]: [...current, compId] };
        });
    };

    const isValid = useMemo(() => {
        return groups.every((g) => {
            const { min, max } = getRules(g);
            const count = (selections[g.id] || []).length;
            return count >= min && count <= max;
        });
    }, [groups, selections]);

    const selectedList = useMemo(() => {
        const list: SelectedComplementResult[] = [];
        for (const g of groups) {
            const ids = selections[g.id] || [];
            for (const comp of g.complements || []) {
                if (ids.includes(comp.id)) {
                    list.push({
                        id: comp.id,
                        name: comp.name,
                        price: Number(comp.price) || 0,
                        group_name: g.name,
                    });
                }
            }
        }
        return list;
    }, [groups, selections]);

    const complementsTotal = selectedList.reduce((sum, c) => sum + c.price, 0);
    const totalUnitPrice = Number(product.price) + complementsTotal;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">{product.name}</h3>
                        <p className="text-xs text-slate-500">
                            Preço base: R$ {Number(product.price).toFixed(2).replace('.', ',')}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Groups */}
                <div className="flex-1 overflow-y-auto p-5 space-y-6">
                    {groups.map((group) => {
                        const { isRequired, min, max } = getRules(group);
                        const chosen = selections[group.id] || [];
                        const groupSatisfied = chosen.length >= min && chosen.length <= max;

                        return (
                            <div key={group.id} className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                                    <div>
                                        <div className="text-sm font-bold text-slate-800">{group.name}</div>
                                        <div className="text-xs text-slate-500">
                                            {min === max
                                                ? `Escolha exatamente ${max}`
                                                : min > 0
                                                ? `Escolha de ${min} até ${max}`
                                                : `Escolha até ${max}`}
                                        </div>
                                    </div>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                            isRequired
                                                ? groupSatisfied
                                                    ? 'bg-emerald-100 text-emerald-700'
                                                    : 'bg-amber-100 text-amber-800'
                                                : 'bg-slate-200 text-slate-700'
                                        }`}
                                    >
                                        {isRequired ? (groupSatisfied ? 'Ok' : 'Obrigatório') : 'Opcional'}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    {(group.complements || [])
                                        .filter((c) => c.is_active !== false)
                                        .map((comp) => {
                                            const isSelected = chosen.includes(comp.id);
                                            const disabled = !isSelected && max > 1 && chosen.length >= max;

                                            return (
                                                <button
                                                    key={comp.id}
                                                    type="button"
                                                    disabled={disabled}
                                                    onClick={() => toggleOption(group, comp.id)}
                                                    className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left transition ${
                                                        isSelected
                                                            ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500/20'
                                                            : disabled
                                                            ? 'border-slate-200 bg-slate-50 opacity-50 cursor-not-allowed'
                                                            : 'border-slate-200 bg-white hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        {comp.image_url && (
                                                            <img
                                                                src={comp.image_url}
                                                                alt={comp.name}
                                                                className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                                                            />
                                                        )}
                                                        <div className="min-w-0">
                                                            <div className="text-sm font-semibold text-slate-800 truncate">
                                                                {comp.name}
                                                            </div>
                                                            {comp.description && (
                                                                <div className="text-xs text-slate-500 truncate">
                                                                    {comp.description}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-3 shrink-0">
                                                        <span className="text-xs font-bold text-slate-900">
                                                            {Number(comp.price) > 0
                                                                ? `+ R$ ${Number(comp.price).toFixed(2).replace('.', ',')}`
                                                                : 'Grátis'}
                                                        </span>
                                                        <span
                                                            className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                                                                isSelected
                                                                    ? 'bg-blue-600 border-blue-600 text-white'
                                                                    : 'border-slate-300 bg-white'
                                                            }`}
                                                        >
                                                            {isSelected && <Check className="w-3.5 h-3.5" />}
                                                        </span>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                        {!isValid ? (
                            <span className="text-xs text-amber-700 font-medium flex items-center gap-1.5">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                Selecione os itens obrigatórios
                            </span>
                        ) : (
                            <span className="text-xs text-slate-600 font-medium">
                                {selectedList.length} complemento(s)
                            </span>
                        )}
                        {groups.every((group) => getRules(group).min === 0) && (
                            <button
                                type="button"
                                onClick={() => onConfirm([], Number(product.price) || 0)}
                                className="px-3 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-white"
                            >
                                Pular complementos
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        disabled={!isValid}
                        onClick={() => onConfirm(selectedList, totalUnitPrice)}
                        style={{ backgroundColor: primaryColor }}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm disabled:opacity-40"
                    >
                        Adicionar • R$ {totalUnitPrice.toFixed(2).replace('.', ',')}
                    </button>
                </div>
            </div>
        </div>
    );
}
