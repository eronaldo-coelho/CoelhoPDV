import React, { useCallback, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import ProductDescriptionAssistant from '../../components/ProductDescriptionAssistant';
import ProductTaxFields, { type ProductTaxData } from '../../components/ProductTaxFields';
import ProductComplementsAndChannelSection, {
    type ComplementGroupOption,
    type SelectedComplementGroup,
} from '../../components/ProductComplementsAndChannelSection';
import ProductMediaEditor, { type ProductMediaData } from '../../components/ProductMediaEditor';
import {
    ArrowLeft,
    Package,
    DollarSign,
    Boxes,
    Barcode,
    Infinity as InfinityIcon,
    Plus,
    AlertCircle,
    X,
} from 'lucide-react';

interface Category {
    id: number;
    name: string;
    icon?: string | null;
}

interface CreateProductProps {
    categories: Category[];
    complementGroups?: ComplementGroupOption[];
    fiscalDefaults?: {
        default_cfop?: string | null;
        default_origem?: string | null;
        default_csosn_icms?: string | null;
        default_cst_icms?: string | null;
        default_cst_pis?: string | null;
        default_cst_cofins?: string | null;
        default_aliquota_icms?: number;
        default_aliquota_pis?: number;
        default_aliquota_cofins?: number;
    } | null;
}

const UNITS = [
    { value: 'UN', label: 'UN — Unidade' },
    { value: 'KG', label: 'KG — Quilograma' },
    { value: 'G', label: 'G — Grama' },
    { value: 'L', label: 'L — Litro' },
    { value: 'ML', label: 'ML — Mililitro' },
    { value: 'CX', label: 'CX — Caixa' },
    { value: 'PCT', label: 'PCT — Pacote' },
    { value: 'M', label: 'M — Metro' },
    { value: 'PAR', label: 'PAR — Par' },
];

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

export default function CreateProduct({
    categories = [],
    complementGroups = [],
    fiscalDefaults,
}: CreateProductProps) {
    const primary = 'var(--brand-primary)';

    const [availableGroups, setAvailableGroups] =
        useState<ComplementGroupOption[]>(complementGroups);

    const form = useForm({
        name: '',
        category_id: '' as string | number,
        description: '',
        price: '',
        cost_price: '',
        stock_quantity: '',
        min_stock: '5',
        unit: 'UN',
        sku: '',
        barcode: '',
        is_active: true,
        channel: 'both' as 'both' | 'pos_only' | 'delivery_only',
        complement_groups: [] as SelectedComplementGroup[],
        images: [] as File[],
        image_order: [] as string[],
        remove_image: false,
        video: null as File | null,
        remove_video: false,
        tax: {
            ncm: '',
            cfop: fiscalDefaults?.default_cfop || '',
            origem: fiscalDefaults?.default_origem || '0',
            cst_icms: fiscalDefaults?.default_cst_icms || '',
            csosn_icms: fiscalDefaults?.default_csosn_icms || '',
            aliquota_icms:
                fiscalDefaults?.default_aliquota_icms != null
                    ? String(fiscalDefaults.default_aliquota_icms)
                    : '',
            cst_pis: fiscalDefaults?.default_cst_pis || '',
            aliquota_pis:
                fiscalDefaults?.default_aliquota_pis != null
                    ? String(fiscalDefaults.default_aliquota_pis)
                    : '',
            cst_cofins: fiscalDefaults?.default_cst_cofins || '',
            aliquota_cofins:
                fiscalDefaults?.default_aliquota_cofins != null
                    ? String(fiscalDefaults.default_aliquota_cofins)
                    : '',
            aliquota_iss: '',
        } satisfies ProductTaxData,
    });

    const isUnlimitedStock = form.data.stock_quantity === '';

    const priceNum = parseFloat(form.data.price) || 0;
    const costNum = parseFloat(form.data.cost_price) || 0;
    const profit = priceNum - costNum;
    const marginPercent =
        priceNum > 0 && costNum > 0 ? ((profit / priceNum) * 100).toFixed(1) : null;

    const errorList = Object.values(form.errors).filter(Boolean);

    const handleMediaChange = useCallback((media: ProductMediaData) => {
        form.setData((data) => ({
            ...data,
            images: media.images,
            image_order: media.imageOrder,
            remove_image: media.removeImages,
            video: media.video,
            remove_video: media.removeVideo,
        }));
    }, [form.setData]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/estoque/products', {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    return (
        <AppLayout title="Novo Produto">
            <Head title="Novo Produto - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                {/* Cabeçalho */}
                <div className="flex items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/estoque"
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            title="Voltar ao estoque"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                    </div>
                </div>

                {/* Resumo de Erros */}
                {errorList.length > 0 && (
                    <div
                        role="alert"
                        className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3"
                    >
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-xs sm:text-sm text-rose-800 space-y-1 font-medium">
                            {errorList.map((err, i) => (
                                <p key={i}>{err}</p>
                            ))}
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* 1. Informações Básicas */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                            <Package className="w-5 h-5 text-blue-600" />
                            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                Informações Básicas
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {/* Nome (Obrigatório) */}
                            <div className="md:col-span-2">
                                <label
                                    htmlFor="new-product-name"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Nome do Produto <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="new-product-name"
                                    type="text"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="Ex: Refrigerante Cola 350ml, X-Burger Artesanal, Camiseta Básica..."
                                    className={inputClass}
                                />
                                {form.errors.name && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.name}
                                    </p>
                                )}
                            </div>

                            {/* Categoria (Opcional) */}
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="new-product-category"
                                        className="block text-xs font-bold text-slate-700"
                                    >
                                        Categoria{' '}
                                        <span className="text-xs font-normal text-slate-400">
                                            (Opcional)
                                        </span>
                                    </label>
                                    <Link
                                        href="/estoque/categorias/criar"
                                        className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-700"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>Nova categoria</span>
                                    </Link>
                                </div>
                                <select
                                    id="new-product-category"
                                    value={form.data.category_id}
                                    onChange={(e) => form.setData('category_id', e.target.value)}
                                    className={`${inputClass} bg-white`}
                                >
                                    <option value="">Sem categoria</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.category_id && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.category_id}
                                    </p>
                                )}
                            </div>

                            {/* Unidade de Medida (Opcional) */}
                            <div>
                                <label
                                    htmlFor="new-product-unit"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Unidade de Medida
                                </label>
                                <select
                                    id="new-product-unit"
                                    value={form.data.unit}
                                    onChange={(e) => form.setData('unit', e.target.value)}
                                    className={`${inputClass} bg-white`}
                                >
                                    {UNITS.map((u) => (
                                        <option key={u.value} value={u.value}>
                                            {u.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Descrição (Opcional) */}
                            <div className="md:col-span-2">
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="new-product-description"
                                        className="block text-xs font-bold text-slate-700"
                                    >
                                        Descrição{' '}
                                        <span className="text-xs font-normal text-slate-400">
                                            (Opcional)
                                        </span>
                                    </label>
                                    <span className="text-xs text-slate-400 tabular-nums">
                                        {form.data.description.length}/500
                                    </span>
                                </div>
                                <div className="relative">
                                    <textarea
                                        id="new-product-description"
                                        rows={3}
                                        maxLength={500}
                                        value={form.data.description}
                                        onChange={(e) => form.setData('description', e.target.value)}
                                        placeholder="Ingredientes, tamanho, observações para o cliente ou vendedor..."
                                        className={`${inputClass} resize-none`}
                                    />
                                    <ProductDescriptionAssistant
                                        name={form.data.name}
                                        description={form.data.description}
                                        category={categories.find((category) => String(category.id) === String(form.data.category_id))?.name ?? ''}
                                        onApply={(suggestion) => form.setData('description', suggestion)}
                                    />
                                </div>
                            </div>

                            <ProductMediaEditor onChange={handleMediaChange} />
                        </div>
                    </div>

                    {/* 2. Preços e Margem */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <DollarSign className="w-5 h-5 text-emerald-600" />
                                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                    Preços
                                </h2>
                            </div>
                            {marginPercent !== null && (
                                <span
                                    className={`text-xs font-bold px-3 py-1 rounded-full tabular-nums ${
                                        profit >= 0
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-rose-50 text-rose-700'
                                    }`}
                                >
                                    Margem: {marginPercent}% ({formatBRL(profit)})
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {/* Preço de Venda (Obrigatório) */}
                            <div>
                                <label
                                    htmlFor="new-product-price"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Preço de Venda (R$) <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="new-product-price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    required
                                    value={form.data.price}
                                    onChange={(e) => form.setData('price', e.target.value)}
                                    placeholder="0,00"
                                    className={`${inputClass} font-bold tabular-nums`}
                                />
                                {form.errors.price && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.price}
                                    </p>
                                )}
                            </div>

                            {/* Preço de Custo (Opcional) */}
                            <div>
                                <label
                                    htmlFor="new-product-cost"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Preço de Custo (R$){' '}
                                    <span className="text-xs font-normal text-slate-400">
                                        (Opcional)
                                    </span>
                                </label>
                                <input
                                    id="new-product-cost"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={form.data.cost_price}
                                    onChange={(e) => form.setData('cost_price', e.target.value)}
                                    placeholder="0,00"
                                    className={`${inputClass} tabular-nums`}
                                />
                                <p className="mt-1 text-xs text-slate-500">
                                    Usado para calcular lucro e valor total do estoque.
                                </p>
                            </div>
                        </div>
                    </div>

                    <ProductTaxFields
                        value={form.data.tax}
                        onChange={(field, value) =>
                            form.setData('tax', { ...form.data.tax, [field]: value })
                        }
                        errors={form.errors}
                    />

                    {/* 3. Estoque */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <Boxes className="w-5 h-5 text-amber-600" />
                                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                    Controle de Estoque
                                </h2>
                            </div>
                            {isUnlimitedStock && (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                                    <InfinityIcon className="w-3.5 h-3.5" />
                                    <span>Estoque Ilimitado</span>
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {/* Quantidade em Estoque (Opcional - vazio = ilimitado) */}
                            <div>
                                <label
                                    htmlFor="new-product-stock"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Quantidade em Estoque{' '}
                                    <span className="text-xs font-normal text-slate-400">
                                        (Opcional)
                                    </span>
                                </label>
                                <input
                                    id="new-product-stock"
                                    type="number"
                                    min="0"
                                    value={form.data.stock_quantity}
                                    onChange={(e) => form.setData('stock_quantity', e.target.value)}
                                    placeholder="Deixe vazio para estoque ilimitado"
                                    className={`${inputClass} tabular-nums`}
                                />
                                <p className="mt-1 text-xs text-slate-500">
                                    Vazio significa <strong>estoque ilimitado</strong>, sem bloqueio na
                                    venda.
                                </p>
                                {form.errors.stock_quantity && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.stock_quantity}
                                    </p>
                                )}
                            </div>

                            {/* Estoque Mínimo (Opcional) */}
                            <div className={isUnlimitedStock ? 'opacity-50 pointer-events-none' : ''}>
                                <label
                                    htmlFor="new-product-min-stock"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Estoque Mínimo (Alerta)
                                </label>
                                <input
                                    id="new-product-min-stock"
                                    type="number"
                                    min="0"
                                    disabled={isUnlimitedStock}
                                    value={form.data.min_stock}
                                    onChange={(e) => form.setData('min_stock', e.target.value)}
                                    placeholder="5"
                                    className={`${inputClass} tabular-nums`}
                                />
                                <p className="mt-1 text-xs text-slate-500">
                                    Avisa quando a quantidade atingir este limite.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* 4. Códigos, Visual e Status */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                            <Barcode className="w-5 h-5 text-violet-600" />
                            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                Códigos e Identificação
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {/* SKU (Opcional) */}
                            <div>
                                <label
                                    htmlFor="new-product-sku"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    SKU / Código Interno
                                </label>
                                <input
                                    id="new-product-sku"
                                    type="text"
                                    value={form.data.sku}
                                    onChange={(e) => form.setData('sku', e.target.value)}
                                    placeholder="Gerado automaticamente se vazio"
                                    className={`${inputClass} font-mono`}
                                />
                            </div>

                            {/* Código de Barras (Opcional) */}
                            <div>
                                <label
                                    htmlFor="new-product-barcode"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Código de Barras (EAN / GTIN)
                                </label>
                                <input
                                    id="new-product-barcode"
                                    type="text"
                                    value={form.data.barcode}
                                    onChange={(e) => form.setData('barcode', e.target.value)}
                                    placeholder="Ex: 7891000100103"
                                    className={`${inputClass} font-mono tabular-nums`}
                                />
                            </div>

                            {/* Ativo */}
                            <div className="flex items-center pt-2">
                                <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={form.data.is_active}
                                        onChange={(e) => form.setData('is_active', e.target.checked)}
                                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                    />
                                    <div>
                                        <span className="text-sm font-bold text-slate-800 block">
                                            Produto ativo para venda
                                        </span>
                                        <span className="text-xs text-slate-500">
                                            Exibir imediatamente nos canais habilitados
                                        </span>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </div>

                    <ProductComplementsAndChannelSection
                        channel={form.data.channel}
                        onChannelChange={(val) => form.setData('channel', val)}
                        availableGroups={availableGroups}
                        selectedGroups={form.data.complement_groups}
                        onSelectedGroupsChange={(groups) =>
                            form.setData('complement_groups', groups)
                        }
                        onGroupCreated={(group) => setAvailableGroups((prev) => [...prev, group])}
                        primaryColor={primary}
                    />

                    {/* Ações */}
                    <div className="flex w-full flex-col-reverse gap-3 pt-1">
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
                            className="inline-flex w-full items-center justify-center px-6 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
                            style={{ backgroundColor: primary }}
                        >
                            <span>Salvar</span>
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}