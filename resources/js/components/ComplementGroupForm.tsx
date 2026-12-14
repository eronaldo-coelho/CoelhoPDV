import React, { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Plus, Trash2, Upload, Image as ImageIcon, X } from 'lucide-react';

export interface ProductOption {
    id: number;
    name: string;
    price: number;
}

export interface ComplementItemForm {
    id?: number;
    product_id?: number | null;
    name: string;
    description?: string;
    image_url?: string | null;
    preview_url?: string | null;
    image?: File | null;
    remove_image?: boolean;
    price: number;
    is_active: boolean;
}

export interface ComplementGroupFormData {
    id?: number;
    name: string;
    description?: string | null;
    is_required: boolean;
    min_choices: number;
    max_choices: number;
    complements: ComplementItemForm[];
}

interface Props {
    initialGroup?: ComplementGroupFormData;
    products: ProductOption[];
    primaryColor?: string;
}

const emptyItem = (): ComplementItemForm => ({
    product_id: null,
    name: '',
    description: '',
    image_url: null,
    preview_url: null,
    image: null,
    remove_image: false,
    price: 0,
    is_active: true,
});

export default function ComplementGroupForm({
    initialGroup,
    products,
    primaryColor = '#2563eb',
}: Props) {
    const [saving, setSaving] = useState(false);
    const [name, setName] = useState(initialGroup?.name || '');
    const [description, setDescription] = useState(initialGroup?.description || '');
    const [isRequired, setIsRequired] = useState(initialGroup?.is_required ?? false);
    const [minChoices, setMinChoices] = useState(initialGroup?.min_choices ?? 0);
    const [maxChoices, setMaxChoices] = useState(initialGroup?.max_choices ?? 1);
    const [items, setItems] = useState<ComplementItemForm[]>(
        initialGroup?.complements && initialGroup.complements.length > 0
            ? initialGroup.complements.map((c) => ({
                  id: c.id,
                  product_id: c.product_id || null,
                  name: c.name,
                  description: c.description || '',
                  image_url: c.image_url || null,
                  preview_url: null,
                  image: null,
                  remove_image: false,
                  price: Number(c.price) || 0,
                  is_active: c.is_active ?? true,
              }))
            : [emptyItem()]
    );

    const updateItem = (idx: number, patch: Partial<ComplementItemForm>) => {
        setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const validItems = items.filter((i) => i.name.trim() !== '');
        const payload: any = {
            name,
            description,
            is_required: isRequired,
            min_choices: isRequired ? Math.max(1, minChoices) : minChoices,
            max_choices: Math.max(isRequired ? Math.max(1, minChoices) : minChoices, maxChoices),
            is_active: true,
            complements: validItems.map((it) => ({
                id: it.id,
                product_id: it.product_id || null,
                name: it.name,
                description: it.description || '',
                price: Number(it.price) || 0,
                is_active: it.is_active ?? true,
                image: it.image || undefined,
                remove_image: it.remove_image ? 1 : 0,
            })),
        };

        setSaving(true);
        if (initialGroup?.id) {
            router.post(`/estoque/complementos/${initialGroup.id}`, { ...payload, _method: 'PUT' }, {
                forceFormData: true,
                onFinish: () => setSaving(false),
            });
        } else {
            router.post('/estoque/complementos', payload, {
                forceFormData: true,
                onFinish: () => setSaving(false),
            });
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
                <h2 className="text-sm font-bold text-slate-800">Dados do Grupo</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Nome do Grupo <span className="text-rose-500">*</span>
                        </label>
                        <input
                            required
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ex.: Adicionais, Escolha até 2 sabores, Ponto da carne"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Descrição (opcional)
                        </label>
                        <input
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Ex.: Escolha os ingredientes extras do seu lanche"
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        />
                    </div>

                    <div className="flex items-center gap-2 md:col-span-2">
                        <input
                            id="is_required"
                            type="checkbox"
                            checked={isRequired}
                            onChange={(e) => {
                                const checked = e.target.checked;
                                setIsRequired(checked);
                                if (checked && minChoices < 1) setMinChoices(1);
                            }}
                            className="rounded border-slate-300"
                        />
                        <label htmlFor="is_required" className="text-sm font-medium text-slate-700">
                            Seleção obrigatória na hora da compra
                        </label>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Mínimo de escolhas
                        </label>
                        <input
                            type="number"
                            min={isRequired ? 1 : 0}
                            max={50}
                            value={minChoices}
                            onChange={(e) => setMinChoices(Number(e.target.value) || 0)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Máximo de escolhas
                        </label>
                        <input
                            type="number"
                            min={1}
                            max={50}
                            value={maxChoices}
                            onChange={(e) => setMaxChoices(Number(e.target.value) || 1)}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                        />
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-sm font-bold text-slate-800">Itens / Complementos do Grupo</h2>
                        <p className="text-xs text-slate-500">
                            Adicione foto, nome, descrição e valor adicional de cada opção.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setItems((prev) => [...prev, emptyItem()])}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <Plus className="w-4 h-4" /> Adicionar Complemento
                    </button>
                </div>

                <div className="space-y-4">
                    {items.map((item, idx) => {
                        const displayImage = !item.remove_image ? (item.preview_url || item.image_url) : null;

                        return (
                            <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-4">
                                {/* Foto Preview */}
                                <div className="flex flex-col items-center gap-2 shrink-0">
                                    <div className="w-20 h-20 rounded-xl border border-slate-300 bg-white overflow-hidden flex items-center justify-center">
                                        {displayImage ? (
                                            <img
                                                src={displayImage}
                                                alt={item.name || 'Preview'}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <ImageIcon className="w-7 h-7 text-slate-300" />
                                        )}
                                    </div>
                                    <label className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                                        <Upload className="w-3 h-3" />
                                        {displayImage ? 'Trocar' : 'Foto'}
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                const file = e.target.files?.[0] || null;
                                                if (file) {
                                                    const preview = URL.createObjectURL(file);
                                                    updateItem(idx, { image: file, preview_url: preview, remove_image: false });
                                                }
                                            }}
                                        />
                                    </label>
                                    {displayImage && (
                                        <button
                                            type="button"
                                            onClick={() => updateItem(idx, { image: null, preview_url: null, image_url: null, remove_image: true })}
                                            className="text-[11px] text-rose-600 hover:underline"
                                        >
                                            Remover
                                        </button>
                                    )}
                                </div>

                                {/* Campos */}
                                <div className="flex-1 grid grid-cols-12 gap-3 items-start">
                                    <div className="col-span-12 sm:col-span-6">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Nome do Complemento *
                                        </label>
                                        <input
                                            required
                                            placeholder="Ex.: Bacon extra"
                                            value={item.name}
                                            onChange={(e) => updateItem(idx, { name: e.target.value })}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div className="col-span-6 sm:col-span-3">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Valor a mais (R$)
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0}
                                            placeholder="0,00"
                                            value={item.price}
                                            onChange={(e) => updateItem(idx, { price: Number(e.target.value) || 0 })}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div className="col-span-6 sm:col-span-3">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Produto/SKU (opcional)
                                        </label>
                                        <select
                                            value={item.product_id || ''}
                                            onChange={(e) => updateItem(idx, { product_id: e.target.value ? Number(e.target.value) : null })}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-700"
                                        >
                                            <option value="">Sem vínculo SKU</option>
                                            {products.map((p) => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-span-11">
                                        <input
                                            placeholder="Descrição curta (opcional)"
                                            value={item.description || ''}
                                            onChange={(e) => updateItem(idx, { description: e.target.value })}
                                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                                        />
                                    </div>
                                    <div className="col-span-1 flex justify-end pt-1">
                                        {items.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                                                className="text-rose-500 hover:text-rose-700 p-1"
                                                title="Remover item"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="flex w-full flex-col-reverse gap-3">
                <Link
                    href="/estoque/complementos"
                    className="action-cancel w-full justify-center px-5 py-2.5 rounded-xl text-sm"
                >
                    <X className="h-4 w-4" />
                    Cancelar
                </Link>
                <button
                    type="submit"
                    disabled={saving}
                    style={{ backgroundColor: primaryColor }}
                    className="inline-flex w-full items-center justify-center px-6 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm disabled:opacity-50"
                >
                    Salvar
                </button>
            </div>
        </form>
    );
}
