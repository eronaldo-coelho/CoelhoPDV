import React, { useCallback, useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import ProductDescriptionAssistant from '../../components/ProductDescriptionAssistant';
import ProductTaxFields, { type ProductTaxData } from '../../components/ProductTaxFields';
import ProductComplementsAndChannelSection, {
    type ComplementGroupOption,
    type SelectedComplementGroup,
} from '../../components/ProductComplementsAndChannelSection';
import {
    ArrowLeft,
    Package,
    DollarSign,
    Boxes,
    Barcode,
    Trash2,
    Infinity as InfinityIcon,
    Plus,
    AlertCircle,
    X,
} from 'lucide-react';

import ProductMediaEditor, { type ExistingProductImage, type ProductMediaData } from '../../components/ProductMediaEditor';
interface Category {
    id: number;
    name: string;
    icon?: string | null;
}

interface Product {
    id: number;
    category_id: number | null;
    name: string;
    sku: string;
    barcode?: string | null;
    description?: string | null;
    image_url?: string | null;
    images?: ExistingProductImage[];
    video_url?: string | null;
    price: number;
    cost_price: number;
    stock_quantity: number;
    min_stock: number;
    unit: string;
    track_stock: boolean;
    is_active: boolean;
    channel?: 'both' | 'pos_only' | 'delivery_only';
    tax?: Partial<ProductTaxData> | null;
    complement_groups?: Array<{
        id: number;
        is_required: boolean;
        min_choices: number;
        max_choices: number;
        pivot?: {
            is_required?: boolean | null;
            min_choices?: number | null;
            max_choices?: number | null;
        };
    }>;
}

interface EditProductProps {
    product: Product;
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

export default function EditProduct({
    product,
    categories = [],
    complementGroups = [],
    fiscalDefaults,
}: EditProductProps) {
    const primary = 'var(--brand-primary)';

    const [availableGroups, setAvailableGroups] =
        useState<ComplementGroupOption[]>(complementGroups);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const initialGroups: SelectedComplementGroup[] = useMemo(
        () =>
            (product.complement_groups || []).map((g) => ({
                id: g.id,
                is_required: g.pivot?.is_required ?? g.is_required,
                min_choices: g.pivot?.min_choices ?? g.min_choices,
                max_choices: g.pivot?.max_choices ?? g.max_choices,
            })),
        [product.complement_groups]
    );

    const form = useForm({
        name: product.name || '',
        category_id: product.category_id ?? ('' as string | number),
        description: product.description || '',
        price: String(product.price ?? ''),
        cost_price: product.cost_price ? String(product.cost_price) : '',
        track_stock: Boolean(product.track_stock),
        stock_quantity: product.track_stock ? String(product.stock_quantity ?? 0) : '',
        min_stock: String(product.min_stock ?? 5),
        unit: product.unit || 'UN',
        sku: product.sku || '',
        barcode: product.barcode || '',
        is_active: Boolean(product.is_active),
        channel: (product.channel || 'both') as 'both' | 'pos_only' | 'delivery_only',
        complement_groups: initialGroups,
        images: [] as File[],
        image_order: [] as string[],
        remove_image: false,
        video: null as File | null,
        remove_video: false,
        tax: {
            ncm: product.tax?.ncm ?? '',
            cfop: product.tax?.cfop ?? fiscalDefaults?.default_cfop ?? '',
            origem: product.tax?.origem ?? fiscalDefaults?.default_origem ?? '0',
            cst_icms: product.tax?.cst_icms ?? fiscalDefaults?.default_cst_icms ?? '',
            csosn_icms: product.tax?.csosn_icms ?? fiscalDefaults?.default_csosn_icms ?? '',
            aliquota_icms: String(
                product.tax?.aliquota_icms ?? fiscalDefaults?.default_aliquota_icms ?? ''
            ),
            cst_pis: product.tax?.cst_pis ?? fiscalDefaults?.default_cst_pis ?? '',
            aliquota_pis: String(
                product.tax?.aliquota_pis ?? fiscalDefaults?.default_aliquota_pis ?? ''
            ),
            cst_cofins: product.tax?.cst_cofins ?? fiscalDefaults?.default_cst_cofins ?? '',
            aliquota_cofins: String(
                product.tax?.aliquota_cofins ?? fiscalDefaults?.default_aliquota_cofins ?? ''
            ),
            aliquota_iss: String(product.tax?.aliquota_iss ?? ''),
        } satisfies ProductTaxData,
    });

    const isUnlimitedStock = !form.data.track_stock;

    const priceNum = parseFloat(form.data.price) || 0;
    const costNum = parseFloat(form.data.cost_price) || 0;
    const profit = priceNum - costNum;
    const marginPercent =
        priceNum > 0 && costNum > 0 ? ((profit / priceNum) * 100).toFixed(1) : null;

    const errorList = Object.values(form.errors).filter(Boolean);

    const toggleUnlimitedStock = () => {
        if (isUnlimitedStock) {
            form.setData((prev) => ({
                ...prev,
                track_stock: true,
                stock_quantity: prev.stock_quantity || String(product.stock_quantity || 0),
            }));
        } else {
            form.setData((prev) => ({
                ...prev,
                track_stock: false,
            }));
        }
    };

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
        form.post(`/estoque/products/${product.id}`, {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const handleDelete = () => {
        if (deleting) return;
        setDeleting(true);
        router.delete(`/estoque/products/${product.id}`, {
            onFinish: () => setDeleting(false),
        });
    };

    return (
        <AppLayout title={`Editar Produto: ${product.name}`}>
            <Head title={`Editar Produto: ${product.name} - CoelhoPDV`} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                {/* Cabeçalho */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
                    <div className="flex items-center gap-3 min-w-0">
                        <Link
                            href="/estoque"
                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
                            title="Voltar ao estoque"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                    </div>

                    {confirmingDelete ? (
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={handleDelete}
                                className="action-delete inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs cursor-pointer"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{deleting ? 'Excluindo...' : 'Confirmar Exclusão'}</span>
                            </button>
                            <button
                                type="button"
                                disabled={deleting}
                                onClick={() => setConfirmingDelete(false)}
                                className="action-cancel px-3 py-2 rounded-xl text-xs cursor-pointer"
                            >
                                <X className="w-3.5 h-3.5" />
                                Cancelar
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setConfirmingDelete(true)}
                            className="action-delete inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm cursor-pointer"
                        >
                            <Trash2 className="w-4 h-4" />
                            <span>Excluir Produto</span>
                        </button>
                    )}
                </div>
                {/* Botão Voltar / Cancelar */}
                <Link
                    href="/estoque"
                    className="action-cancel px-4 py-2.5 rounded-xl text-sm cursor-pointer"
                >
                    <X className="w-4 h-4" />
                    Cancelar
                </Link>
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
                            <div className="md:col-span-2">
                                <label
                                    htmlFor="product-name"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Nome do Produto <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="product-name"
                                    type="text"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    className={inputClass}
                                />
                                {form.errors.name && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.name}
                                    </p>
                                )}
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="product-category"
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
                                    id="product-category"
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
                            </div>

                            <div>
                                <label
                                    htmlFor="product-unit"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Unidade de Medida
                                </label>
                                <select
                                    id="product-unit"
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

                            <div className="md:col-span-2">
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="product-description"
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
                                        id="product-description"
                                        rows={3}
                                        maxLength={500}
                                        value={form.data.description}
                                        onChange={(e) => form.setData('description', e.target.value)}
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

                            <ProductMediaEditor
                                existingImages={product.images}
                                existingVideoUrl={product.video_url}
                                onChange={handleMediaChange}
                            />
                        </div>
                    </div>

                    {/* 2. Preços */}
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
                            <div>
                                <label
                                    htmlFor="product-price"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Preço de Venda (R$) <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    id="product-price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    required
                                    value={form.data.price}
                                    onChange={(e) => form.setData('price', e.target.value)}
                                    className={`${inputClass} font-bold tabular-nums`}
                                />
                                {form.errors.price && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.price}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="product-cost"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Preço de Custo (R$){' '}
                                    <span className="text-xs font-normal text-slate-400">
                                        (Opcional)
                                    </span>
                                </label>
                                <input
                                    id="product-cost"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={form.data.cost_price}
                                    onChange={(e) => form.setData('cost_price', e.target.value)}
                                    className={`${inputClass} tabular-nums`}
                                />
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

                            <button
                                type="button"
                                onClick={toggleUnlimitedStock}
                                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer transition-colors ${
                                    isUnlimitedStock
                                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                                }`}
                            >
                                <InfinityIcon className="w-3.5 h-3.5" />
                                <span>
                                    {isUnlimitedStock
                                        ? 'Estoque Ilimitado (clique p/ controlar)'
                                        : 'Definir como ilimitado'}
                                </span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div>
                                <label
                                    htmlFor="product-stock"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Quantidade em Estoque
                                </label>
                                <input
                                    id="product-stock"
                                    type="number"
                                    min="0"
                                    disabled={isUnlimitedStock}
                                    value={form.data.stock_quantity}
                                    onChange={(e) => form.setData('stock_quantity', e.target.value)}
                                    placeholder={
                                        isUnlimitedStock ? 'Ilimitado' : 'Quantidade atual'
                                    }
                                    className={`${inputClass} tabular-nums disabled:opacity-50`}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="product-min-stock"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Estoque Mínimo (Alerta)
                                </label>
                                <input
                                    id="product-min-stock"
                                    type="number"
                                    min="0"
                                    disabled={isUnlimitedStock}
                                    value={form.data.min_stock}
                                    onChange={(e) => form.setData('min_stock', e.target.value)}
                                    className={`${inputClass} tabular-nums disabled:opacity-50`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* 4. Códigos e Status */}
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
                        <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                            <Barcode className="w-5 h-5 text-violet-600" />
                            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                Códigos e Identificação
                            </h2>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div>
                                <label
                                    htmlFor="product-sku"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    SKU / Código Interno
                                </label>
                                <input
                                    id="product-sku"
                                    type="text"
                                    value={form.data.sku}
                                    onChange={(e) => form.setData('sku', e.target.value)}
                                    className={`${inputClass} font-mono`}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="product-barcode"
                                    className="block text-xs font-bold text-slate-700 mb-1.5"
                                >
                                    Código de Barras (EAN / GTIN)
                                </label>
                                <input
                                    id="product-barcode"
                                    type="text"
                                    value={form.data.barcode}
                                    onChange={(e) => form.setData('barcode', e.target.value)}
                                    className={`${inputClass} font-mono tabular-nums`}
                                />
                            </div>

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
                                            Exibir nos canais habilitados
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

                    {/* Rodapé */}
                    <div className="flex w-full flex-col-reverse gap-3 pt-1">
                        <Link
                            href="/estoque"
                            className="w-full px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                        >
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