import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { ArrowLeft, Tag, Smile, ArrowUpDown, X } from 'lucide-react';

interface CreateCategoryProps {
    nextOrder: number;
}

const PRESET_ICONS = ['🍔', '🍕', '🥤', '🍰', '🍺', '☕', '🥗', '🍟', '👕', '👟', '📱', '💊', '🐾', '🎁', '🛒', '✨'];

export default function CreateCategory({ nextOrder }: CreateCategoryProps) {
    const primary = 'var(--brand-primary)';

    const form = useForm({
        name: '',
        icon: '',
        sort_order: String(nextOrder ?? 1),
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/estoque/categories');
    };

    return (
        <AppLayout title="Nova Categoria">
            <Head title="Nova Categoria" />

            <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6">
                {/* Header */}
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/estoque"
                            className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                            title="Voltar ao estoque"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Main Card */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
                        {/* Preview */}
                        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                Pré-visualização no PDV
                            </span>
                            <div
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-colors"
                                style={{ backgroundColor: 'var(--brand-primary)' }}
                            >
                                {form.data.icon && <span>{form.data.icon}</span>}
                                <span>{form.data.name || 'Nome da Categoria'}</span>
                            </div>
                        </div>

                        {/* Nome da Categoria (Obrigatório) */}
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                                Nome da Categoria <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <Tag className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="text"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="Ex: Bebidas, Lanches, Eletrônicos, Roupas..."
                                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>
                            {form.errors.name && (
                                <p className="mt-1.5 text-xs text-red-600 font-medium">{form.errors.name}</p>
                            )}
                        </div>

                        {/* Ícone / Emoji (Opcional) */}
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                                <span className="inline-flex items-center gap-1.5">
                                    <Smile className="w-4 h-4 text-slate-400" />
                                    Ícone ou Emoji
                                    <span className="text-xs font-normal text-slate-400">(Opcional)</span>
                                </span>
                            </label>
                            <div className="flex flex-wrap gap-2 mb-2.5">
                                {PRESET_ICONS.map((emoji) => (
                                    <button
                                        key={emoji}
                                        type="button"
                                        onClick={() =>
                                            form.setData('icon', form.data.icon === emoji ? '' : emoji)
                                        }
                                        className={`w-9 h-9 rounded-xl border text-lg flex items-center justify-center transition-colors ${
                                            form.data.icon === emoji
                                                ? 'border-blue-500 bg-blue-50'
                                                : 'border-slate-200 bg-white hover:bg-slate-50'
                                        }`}
                                    >
                                        {emoji}
                                    </button>
                                ))}
                            </div>
                            <input
                                type="text"
                                value={form.data.icon}
                                onChange={(e) => form.setData('icon', e.target.value)}
                                placeholder="Ou digite um emoji personalizado..."
                                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                        </div>

                        {/* Ordem de Exibição (Opcional) */}
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                                <span className="inline-flex items-center gap-1.5">
                                    <ArrowUpDown className="w-4 h-4 text-slate-400" />
                                    Ordem de Exibição
                                    <span className="text-xs font-normal text-slate-400">(Opcional)</span>
                                </span>
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={form.data.sort_order}
                                onChange={(e) => form.setData('sort_order', e.target.value)}
                                className="w-40 px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                            />
                            <p className="mt-1 text-xs text-slate-500">
                                Define a posição desta categoria na lista do PDV (menor número aparece primeiro).
                            </p>
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex w-full flex-col-reverse gap-3">
                        <Link
                            href="/estoque"
                            className="action-cancel w-full justify-center px-5 py-2.5 rounded-xl text-sm"
                        >
                            <X className="h-4 w-4" />
                            Cancelar
                        </Link>
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex w-full items-center justify-center px-6 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                            style={{ backgroundColor: primary }}
                        >
                            Salvar
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
