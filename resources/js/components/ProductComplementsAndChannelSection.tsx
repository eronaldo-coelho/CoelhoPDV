import React, { useState } from 'react';
import { Layers, Plus, Store, Truck, Check, X, Trash2 } from 'lucide-react';

export interface ComplementGroupOption {
    id: number;
    name: string;
    description?: string | null;
    is_required: boolean;
    min_choices: number;
    max_choices: number;
    complements?: { id: number; name: string; price: number }[];
}

export interface SelectedComplementGroup {
    id: number;
    is_required: boolean;
    min_choices: number;
    max_choices: number;
}

interface Props {
    channel: 'both' | 'pos_only' | 'delivery_only';
    onChannelChange: (val: 'both' | 'pos_only' | 'delivery_only') => void;
    availableGroups: ComplementGroupOption[];
    selectedGroups: SelectedComplementGroup[];
    onSelectedGroupsChange: (groups: SelectedComplementGroup[]) => void;
    onGroupCreated: (group: ComplementGroupOption) => void;
    primaryColor?: string;
}

export default function ProductComplementsAndChannelSection({
    channel,
    onChannelChange,
    availableGroups,
    selectedGroups,
    onSelectedGroupsChange,
    onGroupCreated,
    primaryColor = '#2563eb',
}: Props) {
    const [showNewGroupModal, setShowNewGroupModal] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newName, setNewName] = useState('');
    const [newRequired, setNewRequired] = useState(false);
    const [newMin, setNewMin] = useState(0);
    const [newMax, setNewMax] = useState(1);
    const [newItems, setNewItems] = useState<{ name: string; price: number }[]>([
        { name: '', price: 0 },
    ]);

    const toggleGroup = (group: ComplementGroupOption) => {
        const exists = selectedGroups.find((g) => g.id === group.id);
        if (exists) {
            onSelectedGroupsChange(selectedGroups.filter((g) => g.id !== group.id));
        } else {
            onSelectedGroupsChange([
                ...selectedGroups,
                {
                    id: group.id,
                    is_required: group.is_required,
                    min_choices: group.min_choices,
                    max_choices: group.max_choices,
                },
            ]);
        }
    };

    const updateSelectedGroup = (id: number, patch: Partial<SelectedComplementGroup>) => {
        onSelectedGroupsChange(
            selectedGroups.map((g) => (g.id === id ? { ...g, ...patch } : g))
        );
    };

    const handleCreateGroup = async (e: React.FormEvent) => {
        e.preventDefault();
        const validItems = newItems.filter((i) => i.name.trim() !== '');
        if (!newName.trim() || validItems.length === 0) return;

        setCreating(true);
        try {
            const csrf =
                document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
            const res = await fetch('/estoque/complementos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    name: newName,
                    is_required: newRequired,
                    min_choices: newRequired ? Math.max(1, newMin) : newMin,
                    max_choices: Math.max(newRequired ? Math.max(1, newMin) : newMin, newMax),
                    is_active: true,
                    complements: validItems.map((i) => ({
                        name: i.name,
                        price: Number(i.price) || 0,
                        is_active: true,
                    })),
                }),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.group) {
                    onGroupCreated(data.group);
                    onSelectedGroupsChange([
                        ...selectedGroups,
                        {
                            id: data.group.id,
                            is_required: data.group.is_required,
                            min_choices: data.group.min_choices,
                            max_choices: data.group.max_choices,
                        },
                    ]);
                    setShowNewGroupModal(false);
                    setNewName('');
                    setNewRequired(false);
                    setNewMin(0);
                    setNewMax(1);
                    setNewItems([{ name: '', price: 0 }]);
                }
            }
        } finally {
            setCreating(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Canal de Venda */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div>
                    <h3 className="text-sm font-bold text-slate-800">Canal de Venda</h3>
                    <p className="text-xs text-slate-500">
                        Defina onde este produto estará disponível para venda.
                    </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                        { value: 'both' as const, label: 'PDV e Delivery', desc: 'Aparece nos dois', icon: Store },
                        { value: 'pos_only' as const, label: 'Só PDV (Balcão)', desc: 'Apenas frente de caixa', icon: Store },
                        { value: 'delivery_only' as const, label: 'Só Delivery', desc: 'Apenas pedidos delivery', icon: Truck },
                    ].map((opt) => {
                        const Icon = opt.icon;
                        const active = channel === opt.value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => onChannelChange(opt.value)}
                                className={`flex items-start gap-3 p-3 rounded-xl border text-left transition ${
                                    active
                                        ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
                                        : 'border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                <Icon className={`w-4 h-4 mt-0.5 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                                <div>
                                    <div className="text-sm font-bold text-slate-800">{opt.label}</div>
                                    <div className="text-xs text-slate-500">{opt.desc}</div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Grupos de Complementos */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                            <Layers className="w-4 h-4 text-slate-500" />
                            Grupos de Complementos / Adicionais
                        </h3>
                        <p className="text-xs text-slate-500">
                            Selecione um ou mais grupos de complementos para este produto ou crie um novo agora.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowNewGroupModal(true)}
                        style={{ backgroundColor: primaryColor }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white shadow-sm"
                    >
                        <Plus className="w-3.5 h-3.5" /> Criar Novo Grupo
                    </button>
                </div>

                {availableGroups.length === 0 ? (
                    <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl border border-dashed border-slate-200">
                        Nenhum grupo de complementos cadastrado ainda. Clique em "Criar Novo Grupo" acima para adicionar.
                    </p>
                ) : (
                    <div className="space-y-2.5">
                        {availableGroups.map((group) => {
                            const selected = selectedGroups.find((g) => g.id === group.id);
                            return (
                                <div
                                    key={group.id}
                                    className={`rounded-xl border p-3.5 transition ${
                                        selected ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 bg-white'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-3">
                                        <button
                                            type="button"
                                            onClick={() => toggleGroup(group)}
                                            className="flex items-center gap-2.5 text-left flex-1"
                                        >
                                            <span
                                                className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                                                    selected
                                                        ? 'bg-blue-600 border-blue-600 text-white'
                                                        : 'border-slate-300 bg-white'
                                                }`}
                                            >
                                                {selected && <Check className="w-3.5 h-3.5" />}
                                            </span>
                                            <div>
                                                <div className="text-sm font-bold text-slate-800">{group.name}</div>
                                                <div className="text-xs text-slate-500">
                                                    {group.complements?.length ?? 0} opções •{' '}
                                                    {group.is_required ? 'Obrigatório' : 'Opcional'} (Mín {group.min_choices} / Máx {group.max_choices})
                                                </div>
                                            </div>
                                        </button>
                                    </div>

                                    {selected && (
                                        <div className="mt-3 pt-3 border-t border-blue-200/70 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                                            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                                <input
                                                    type="checkbox"
                                                    checked={selected.is_required}
                                                    onChange={(e) => {
                                                        const req = e.target.checked;
                                                        updateSelectedGroup(group.id, {
                                                            is_required: req,
                                                            min_choices: req ? Math.max(1, selected.min_choices) : selected.min_choices,
                                                        });
                                                    }}
                                                    className="rounded border-slate-300"
                                                />
                                                Obrigatório neste produto
                                            </label>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs text-slate-600">Mín:</span>
                                                <input
                                                    type="number"
                                                    min={selected.is_required ? 1 : 0}
                                                    max={50}
                                                    value={selected.min_choices}
                                                    onChange={(e) =>
                                                        updateSelectedGroup(group.id, {
                                                            min_choices: Number(e.target.value) || 0,
                                                        })
                                                    }
                                                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                                                />
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs text-slate-600">Máx:</span>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={50}
                                                    value={selected.max_choices}
                                                    onChange={(e) =>
                                                        updateSelectedGroup(group.id, {
                                                            max_choices: Number(e.target.value) || 1,
                                                        })
                                                    }
                                                    className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal Criar Novo Grupo Inline */}
            {showNewGroupModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                            <h3 className="text-base font-bold text-slate-900">Criar Grupo de Complementos</h3>
                            <button type="button" onClick={() => setShowNewGroupModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateGroup} className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">Nome do Grupo *</label>
                                <input
                                    required
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    placeholder="Ex.: Adicionais, Molhos, Borda"
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={newRequired}
                                    onChange={(e) => {
                                        setNewRequired(e.target.checked);
                                        if (e.target.checked && newMin < 1) setNewMin(1);
                                    }}
                                    className="rounded border-slate-300"
                                />
                                Obrigatório escolher na compra
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Mínimo</label>
                                    <input
                                        type="number"
                                        min={newRequired ? 1 : 0}
                                        value={newMin}
                                        onChange={(e) => setNewMin(Number(e.target.value) || 0)}
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">Máximo</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={newMax}
                                        onChange={(e) => setNewMax(Number(e.target.value) || 1)}
                                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2 border-t border-slate-200 pt-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-700">Opções do Grupo</span>
                                    <button
                                        type="button"
                                        onClick={() => setNewItems((p) => [...p, { name: '', price: 0 }])}
                                        className="text-xs font-semibold text-blue-600 hover:underline"
                                    >
                                        + Adicionar opção
                                    </button>
                                </div>
                                {newItems.map((item, idx) => (
                                    <div key={idx} className="flex gap-2 items-center">
                                        <input
                                            required
                                            placeholder="Nome (ex.: Bacon)"
                                            value={item.name}
                                            onChange={(e) =>
                                                setNewItems((p) =>
                                                    p.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it))
                                                )
                                            }
                                            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                                        />
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            placeholder="R$"
                                            value={item.price}
                                            onChange={(e) =>
                                                setNewItems((p) =>
                                                    p.map((it, i) => (i === idx ? { ...it, price: Number(e.target.value) || 0 } : it))
                                                )
                                            }
                                            className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                                        />
                                        {newItems.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => setNewItems((p) => p.filter((_, i) => i !== idx))}
                                                className="text-rose-500 p-1"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <div className="flex w-full flex-col-reverse gap-2 pt-3 border-t border-slate-200">
                                <button
                                    type="button"
                                    onClick={() => setShowNewGroupModal(false)}
                                    className="action-cancel w-full justify-center px-4 py-2 rounded-xl text-sm"
                                >
                                    <X className="h-4 w-4" />
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={creating}
                                    style={{ backgroundColor: primaryColor }}
                                    className="action-confirm w-full justify-center px-5 py-2 rounded-xl text-sm disabled:pointer-events-none"
                                >
                                    Salvar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
