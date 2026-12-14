import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import Modal from '../../components/Modal';
import {
    Plus,
    Search,
    Package,
    Edit3,
    Trash2,
    Tag,
    AlertTriangle,
    X,
    Layers,
    Infinity as InfinityIcon,
    Download,
    FileSpreadsheet,
    Upload,
    Globe2,
    Sparkles,
    CheckCircle2,
    Circle,
    LoaderCircle,
    AlertCircle,
} from 'lucide-react';

interface Category {
    id: number;
    name: string;
    color?: string;
}

interface Product {
    id: number;
    category_id: number | null;
    name: string;
    sku: string;
    description?: string | null;
    image_url?: string | null;
    images?: Array<{ id: number; image_url: string; sort_order: number }>;
    price: number;
    promotional_price?: number | null;
    cost_price: number;
    stock_quantity: number;
    min_stock: number;
    unit: string;
    track_stock: boolean;
    is_active: boolean;
    category?: Category | null;
}

interface InventoryProps {
    products: Product[];
    categories: Category[];
}

interface MenuImportJob {
    id: number;
    status: 'queued' | 'processing' | 'completed' | 'failed';
    stage: 'queued' | 'fetching' | 'extracting' | 'images' | 'saving' | 'completed';
    message?: string | null;
    error?: string | null;
    summary?: { products?: number; categories?: number; groups?: number; options?: number } | null;
}

const MENU_IMPORT_STEPS = [
    { key: 'queued', label: 'Aguardando início', description: 'Seu pedido está na fila; você pode sair desta página.' },
    { key: 'extracting', label: 'Obtendo produtos e complementos', description: 'Lendo e organizando as informações do cardápio.' },
    { key: 'images', label: 'Baixando fotos', description: 'Otimizando fotos de produtos e complementos.' },
    { key: 'saving', label: 'Salvando catálogo', description: 'Gravando tudo com segurança na sua loja.' },
    { key: 'completed', label: 'Concluído', description: 'A importação terminou.' },
];

const menuImportCsrfToken = () =>
    document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const isMenuImportForbidden = (message?: string | null) => /HTTP 403/i.test(message ?? '');

const menuImportErrorMessage = (message?: string | null) =>
    isMenuImportForbidden(message)
        ? 'O site de origem recusou a leitura automatizada (HTTP 403). Não tentaremos contornar esse bloqueio; use um cardápio público autorizado ou importe os produtos por CSV.'
        : message || 'Tente novamente com outro endereço de cardápio.';

export default function InventoryIndex({ products = [], categories = [] }: InventoryProps) {
    const primary = 'var(--brand-primary)';

    const [search, setSearch] = useState('');
    const [selectedCat, setSelectedCat] = useState<number | 'all'>('all');
    const [onlyLowStock, setOnlyLowStock] = useState(false);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [adjustingId, setAdjustingId] = useState<number | null>(null);
    const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<number | null>(null);
    const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<number | null>(null);
    const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
    const [importingProducts, setImportingProducts] = useState(false);
    const [menuImportModalOpen, setMenuImportModalOpen] = useState(false);
    const [menuImportUrl, setMenuImportUrl] = useState('');
    const [includeComplements, setIncludeComplements] = useState(true);
    const [menuImportJob, setMenuImportJob] = useState<MenuImportJob | null>(null);
    const [menuImportSubmitting, setMenuImportSubmitting] = useState(false);
    const [menuImportError, setMenuImportError] = useState('');
    const productsCsvInputRef = useRef<HTMLInputElement>(null);

    const lowStockCount = useMemo(
        () =>
            products.filter(
                (p) => p.track_stock && Number(p.stock_quantity) <= Number(p.min_stock)
            ).length,
        [products]
    );

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return products.filter((p) => {
            const matchesSearch =
                !q ||
                p.name.toLowerCase().includes(q) ||
                (p.sku || '').toLowerCase().includes(q);
            const matchesCat = selectedCat === 'all' || p.category_id === selectedCat;
            const matchesLow =
                !onlyLowStock ||
                (p.track_stock && Number(p.stock_quantity) <= Number(p.min_stock));
            return matchesSearch && matchesCat && matchesLow;
        });
    }, [products, search, selectedCat, onlyLowStock]);

    const quickAdjust = (product: Product, delta: number) => {
        if (adjustingId === product.id) return;
        if (delta < 0 && product.track_stock && Number(product.stock_quantity) <= 0) return;

        setAdjustingId(product.id);
        router.post(
            `/estoque/products/${product.id}/adjust`,
            {
                type: delta > 0 ? 'in' : 'out',
                quantity: Math.abs(delta),
                reason: 'Ajuste rápido',
            },
            {
                preserveScroll: true,
                onFinish: () => setAdjustingId(null),
            }
        );
    };

    const deleteProduct = (productId: number) => {
        router.delete(`/estoque/products/${productId}`, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmDeleteProductId(null);
                setSelectedIds((prev) => prev.filter((id) => id !== productId));
            },
        });
    };

    const deleteCategory = (categoryId: number) => {
        router.delete(`/estoque/categories/${categoryId}`, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmDeleteCatId(null);
                if (selectedCat === categoryId) setSelectedCat('all');
            },
        });
    };

    const bulkDelete = () => {
        if (selectedIds.length === 0) return;
        router.post(
            '/estoque/products/bulk-destroy',
            { ids: selectedIds },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    setConfirmBulkDelete(false);
                },
            }
        );
    };

    const allFilteredSelected =
        filtered.length > 0 && filtered.every((p) => selectedIds.includes(p.id));

    const importProducts = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;

        router.post('/estoque/produtos/importar', { file }, {
            forceFormData: true,
            preserveScroll: true,
            onStart: () => setImportingProducts(true),
            onFinish: () => setImportingProducts(false),
        });
    };

    const startMenuImport = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setMenuImportError('');
        setMenuImportSubmitting(true);
        try {
            const response = await fetch('/estoque/importar-cardapio', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': menuImportCsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({ url: menuImportUrl, include_complements: includeComplements }),
            });
            const payload = await response.json();
            if (!response.ok) {
                if (response.status === 429) {
                    throw new Error('Muitas importações iniciadas em sequência. Aguarde um minuto e tente novamente.');
                }
                throw new Error(payload.message || Object.values(payload.errors ?? {}).flat().join(' ') || 'Não foi possível iniciar a importação.');
            }
            setMenuImportJob(payload.job);
            setMenuImportModalOpen(true);
            window.localStorage.setItem('coelhopdv.menu-import.job-id', String(payload.job.id));
        } catch (error) {
            setMenuImportError(error instanceof Error ? error.message : 'Erro ao iniciar a importação.');
        } finally {
            setMenuImportSubmitting(false);
        }
    };

    const closeMenuImportModal = () => {
        setMenuImportModalOpen(false);
        if (menuImportJob?.status === 'failed') {
            window.localStorage.removeItem('coelhopdv.menu-import.job-id');
            setMenuImportJob(null);
        }
    };

    useEffect(() => {
        const savedJobId = window.localStorage.getItem('coelhopdv.menu-import.job-id');
        if (!savedJobId) return;

        let cancelled = false;
        fetch(`/estoque/importar-cardapio/${encodeURIComponent(savedJobId)}`, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        }).then(async (response) => {
            if (!response.ok) throw new Error('Importação não encontrada.');
            const payload = await response.json();
            if (!cancelled) {
                setMenuImportJob(payload.job);
                setMenuImportModalOpen(true);
            }
        }).catch(() => {
            window.localStorage.removeItem('coelhopdv.menu-import.job-id');
        });

        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        if (!menuImportJob || ['completed', 'failed'].includes(menuImportJob.status)) return;
        let checking = false;
        const poll = window.setInterval(async () => {
            if (checking) return;
            checking = true;
            try {
                const response = await fetch(`/estoque/importar-cardapio/${menuImportJob.id}`, {
                    credentials: 'same-origin',
                    headers: { Accept: 'application/json' },
                });
                if (response.ok) {
                    const payload = await response.json();
                    setMenuImportJob(payload.job);
                }
            } catch {
                // A próxima tentativa de consulta recupera falhas temporárias de rede.
            } finally {
                checking = false;
            }
        }, 2000);
        return () => window.clearInterval(poll);
    }, [menuImportJob?.id, menuImportJob?.status]);

    useEffect(() => {
        if (menuImportJob?.status !== 'completed') return;
        router.reload({ only: ['products', 'categories'] });
        const closeTimer = window.setTimeout(() => {
            setMenuImportModalOpen(false);
            setMenuImportJob(null);
            window.localStorage.removeItem('coelhopdv.menu-import.job-id');
        }, 5000);
        return () => window.clearTimeout(closeTimer);
    }, [menuImportJob?.id, menuImportJob?.status]);

    const openMenuImport = () => {
        setMenuImportError('');
        setMenuImportModalOpen(true);
    };

    const currentImportStep = menuImportJob?.status === 'queued'
        ? 0
        : ({ fetching: 1, extracting: 1, images: 2, saving: 3, completed: 4 }[menuImportJob?.stage ?? 'queued'] ?? 0);

    return (
        <AppLayout title="Produtos & Estoque">
            <Head title="Produtos - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5">
                {/* Barra Superior */}
                <div className="bg-white rounded-2xl p-4 shadow-xs border border-slate-200/90 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                    <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar produto por nome ou SKU..."
                            className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none text-sm text-slate-900"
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

                    <div className="flex flex-wrap items-center gap-2">
                        <a
                            href="/estoque/produtos/modelo.csv"
                            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors"
                        >
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                            <span>Modelo CSV</span>
                        </a>
                        <a
                            href="/estoque/produtos/exportar.csv"
                            className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors"
                        >
                            <Download className="w-4 h-4 text-blue-600" />
                            <span>Exportar</span>
                        </a>
                        <label className={`px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${importingProducts ? 'opacity-60 pointer-events-none' : ''}`}>
                            <Upload className="w-4 h-4 text-violet-600" />
                            <span>{importingProducts ? 'Importando…' : 'Importar CSV'}</span>
                            <input ref={productsCsvInputRef} type="file" accept=".csv,text/csv,text/plain" onChange={importProducts} className="sr-only" disabled={importingProducts} />
                        </label>
                        <button
                            type="button"
                            onClick={openMenuImport}
                            className="px-3 py-2.5 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-800 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                            {menuImportJob && ['queued', 'processing'].includes(menuImportJob.status)
                                ? <LoaderCircle className="w-4 h-4 animate-spin" />
                                : <Globe2 className="w-4 h-4" />}
                            <span>{menuImportJob && ['queued', 'processing'].includes(menuImportJob.status) ? 'Acompanhar importação' : 'Obter de outro cardápio'}</span>
                        </button>
                        {lowStockCount > 0 && (
                            <button
                                type="button"
                                onClick={() => setOnlyLowStock((prev) => !prev)}
                                className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors tabular-nums ${
                                    onlyLowStock
                                        ? 'bg-rose-600 border-rose-600 text-white'
                                        : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                                }`}
                            >
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Estoque baixo ({lowStockCount})</span>
                            </button>
                        )}

                        <Link
                            href="/estoque/complementos"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors"
                        >
                            <Layers className="w-4 h-4 text-slate-400" />
                            <span>Complementos</span>
                        </Link>

                        <Link
                            href="/estoque/categorias/criar"
                            className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors"
                        >
                            <Tag className="w-4 h-4 text-slate-400" />
                            <span>Nova Categoria</span>
                        </Link>

                        <Link
                            href="/estoque/produtos/criar"
                            style={{ backgroundColor: primary }}
                            className="px-4 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Novo Produto</span>
                        </Link>
                    </div>
                </div>

                {/* Filtro de Categorias */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <button
                        type="button"
                        onClick={() => setSelectedCat('all')}
                        style={selectedCat === 'all' ? { backgroundColor: primary } : undefined}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all tabular-nums ${
                            selectedCat === 'all'
                                ? 'text-white shadow-xs'
                                : 'bg-white text-slate-600 border border-slate-200/90 hover:bg-slate-50'
                        }`}
                    >
                        Todos ({products.length})
                    </button>

                    {categories.map((cat) => {
                        const isSelected = selectedCat === cat.id;
                        const isConfirmingCat = confirmDeleteCatId === cat.id;

                        return (
                            <div
                                key={cat.id}
                                style={isSelected ? { backgroundColor: primary } : undefined}
                                className={`inline-flex items-center rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                                    isSelected
                                        ? 'text-white shadow-xs'
                                        : 'bg-white text-slate-700 border border-slate-200/90'
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedCat(cat.id)}
                                    className="px-3.5 py-2 cursor-pointer"
                                >
                                    {cat.name}
                                </button>

                                {isConfirmingCat ? (
                                    <div className="flex items-center gap-1 pr-2">
                                        <button
                                            type="button"
                                            onClick={() => deleteCategory(cat.id)}
                                            className="action-delete px-2 py-0.5 rounded-md text-[10px] cursor-pointer"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                            Excluir
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteCatId(null)}
                                            className="action-cancel px-1.5 py-0.5 rounded-md text-[10px] cursor-pointer"
                                        >
                                            <X className="h-3 w-3" />
                                            Não
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <Link
                                            href={`/estoque/categorias/${cat.id}/editar`}
                                            className={`p-1.5 rounded-lg transition-colors ${
                                                isSelected
                                                    ? 'hover:bg-white/20 text-white'
                                                    : 'hover:bg-slate-100 text-slate-400 hover:text-slate-700'
                                            }`}
                                            title={`Editar categoria ${cat.name}`}
                                        >
                                            <Edit3 className="w-3.5 h-3.5" />
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteCatId(cat.id)}
                                            className={`p-1.5 mr-1 rounded-lg transition-colors cursor-pointer ${
                                                isSelected
                                                    ? 'hover:bg-white/20 text-white'
                                                    : 'hover:bg-rose-50 text-slate-400 hover:text-rose-600'
                                            }`}
                                            title={`Excluir categoria ${cat.name}`}
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>

                {/* Barra de Seleção em Lote */}
                {filtered.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-2.5 rounded-xl border border-slate-200/90 shadow-2xs">
                        <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer select-none tabular-nums">
                            <input
                                type="checkbox"
                                checked={allFilteredSelected}
                                onChange={(e) => {
                                    if (e.target.checked) {
                                        const ids = new Set([
                                            ...selectedIds,
                                            ...filtered.map((p) => p.id),
                                        ]);
                                        setSelectedIds(Array.from(ids));
                                    } else {
                                        const filteredSet = new Set(filtered.map((p) => p.id));
                                        setSelectedIds((prev) =>
                                            prev.filter((id) => !filteredSet.has(id))
                                        );
                                    }
                                }}
                                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <span>
                                Selecionar visíveis ({filtered.length})
                                {selectedIds.length > 0 ? ` • ${selectedIds.length} selecionado(s)` : ''}
                            </span>
                        </label>

                        {selectedIds.length > 0 &&
                            (confirmBulkDelete ? (
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-rose-700">
                                        Apagar {selectedIds.length} produto(s)?
                                    </span>
                                    <button
                                        type="button"
                                        onClick={bulkDelete}
                                        className="action-delete px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Confirmar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setConfirmBulkDelete(false)}
                                        className="action-cancel px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                        Cancelar
                                    </button>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setConfirmBulkDelete(true)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-2xs cursor-pointer transition-colors tabular-nums"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Apagar selecionados ({selectedIds.length})</span>
                                </button>
                            ))}
                    </div>
                )}

                {/* Grade de Produtos */}
                {filtered.length === 0 ? (
                    <div className="bg-white rounded-2xl p-12 text-center border border-slate-200/90 shadow-xs">
                        <Package className="w-11 h-11 text-slate-300 mx-auto mb-3" />
                        <h2 className="font-bold text-slate-800 text-base">
                            Nenhum produto encontrado
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                            {products.length === 0
                                ? 'Clique em Novo Produto para cadastrar seus itens com foto e preço.'
                                : 'Tente limpar a busca ou alterar os filtros de categoria e estoque.'}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {filtered.map((product) => {
                            const isLowStock =
                                product.track_stock &&
                                Number(product.stock_quantity) <= Number(product.min_stock);
                            const isSelected = selectedIds.includes(product.id);
                            const isConfirming = confirmDeleteProductId === product.id;
                            const isBusy = adjustingId === product.id;
                            const canDecrement =
                                !product.track_stock || Number(product.stock_quantity) > 0;
                            const primaryImageUrl = product.images?.[0]?.image_url || product.image_url;

                            return (
                                <div
                                    key={product.id}
                                    className={`bg-white rounded-2xl shadow-xs border overflow-hidden flex flex-col transition-colors ${
                                        isSelected
                                            ? 'border-blue-500 ring-2 ring-blue-500/15'
                                            : 'border-slate-200/90 hover:border-slate-300'
                                    }`}
                                >
                                    {/* Imagem e Ações no Topo */}
                                    <div className="h-32 bg-slate-100 relative flex items-center justify-center overflow-hidden">
                                        {primaryImageUrl ? (
                                            <img
                                                src={primaryImageUrl}
                                                alt={product.name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <Package className="w-11 h-11 text-slate-300" />
                                        )}

                                        <div className="absolute top-2.5 left-2.5 flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedIds((prev) =>
                                                            prev.includes(product.id)
                                                                ? prev
                                                                : [...prev, product.id]
                                                        );
                                                    } else {
                                                        setSelectedIds((prev) =>
                                                            prev.filter((id) => id !== product.id)
                                                        );
                                                    }
                                                }}
                                                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 bg-white shadow-xs cursor-pointer"
                                                aria-label={`Selecionar ${product.name}`}
                                            />
                                            {product.category && (
                                                <span className="px-2.5 py-1 rounded-lg bg-slate-900/75 text-white text-[11px] font-semibold">
                                                    {product.category.name}
                                                </span>
                                            )}
                                        </div>

                                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                                            <Link
                                                href={`/estoque/produtos/${product.id}/editar`}
                                                className="p-2 rounded-xl bg-white/95 hover:bg-white text-slate-700 shadow-xs transition-colors"
                                                title="Editar produto"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setConfirmDeleteProductId(
                                                        isConfirming ? null : product.id
                                                    )
                                                }
                                                className="p-2 rounded-xl bg-white/95 hover:bg-rose-50 text-rose-600 shadow-xs transition-colors cursor-pointer"
                                                title="Excluir produto"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>

                                        {!product.is_active && (
                                            <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold">
                                                Inativo
                                            </span>
                                        )}
                                    </div>

                                    {/* Confirmação inline de exclusão */}
                                    {isConfirming && (
                                        <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-rose-800 truncate">
                                                Excluir este produto?
                                            </span>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => deleteProduct(product.id)}
                                                    className="action-delete px-2.5 py-1 rounded-lg text-xs cursor-pointer"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                    Excluir
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDeleteProductId(null)}
                                                    className="action-cancel px-2 py-1 rounded-lg text-xs cursor-pointer"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                    Não
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Corpo e Ajuste de Estoque */}
                                    <div className="p-3 flex flex-1 flex-col justify-between space-y-2">
                                        <div>
                                            <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2">
                                                {product.name}
                                            </h3>
                                            {product.promotional_price && product.promotional_price > 0 && product.promotional_price < product.price ? (
                                                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                                                    <span className="text-xs font-semibold text-slate-400 line-through tabular-nums">{formatBRL(product.price)}</span>
                                                    <span className="text-lg font-extrabold tabular-nums text-rose-600">{formatBRL(product.promotional_price)}</span>
                                                </div>
                                            ) : (
                                                <p className="text-lg font-extrabold mt-1 tabular-nums" style={{ color: primary }}>
                                                    {formatBRL(product.price)}
                                                </p>
                                            )}
                                        </div>

                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                {isLowStock && (
                                                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                                                )}
                                                {product.track_stock ? (
                                                    <span
                                                        className={`text-xs font-bold truncate tabular-nums ${
                                                            isLowStock
                                                                ? 'text-rose-600'
                                                                : 'text-slate-600'
                                                        }`}
                                                    >
                                                        Estoque: {product.stock_quantity} {product.unit}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                                                        <InfinityIcon className="w-3.5 h-3.5" />
                                                        <span>Ilimitado</span>
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                    type="button"
                                                    disabled={isBusy || !canDecrement}
                                                    onClick={() => quickAdjust(product, -1)}
                                                    aria-label={`Diminuir estoque de ${product.name}`}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                                >
                                                    -
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => quickAdjust(product, 1)}
                                                    aria-label={`Aumentar estoque de ${product.name}`}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-40 transition-colors"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
            <Modal
                open={menuImportModalOpen}
                onClose={closeMenuImportModal}
                title="Obter de outro cardápio"
                subtitle="Importe produtos, fotos e complementos para sua loja."
                maxWidth="lg"
            >
                {menuImportJob ? (
                    <div className="space-y-5">
                        {menuImportJob.status === 'completed' ? (
                            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-center">
                                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
                                <h3 className="mt-3 text-lg font-bold text-white">Cardápio importado com sucesso</h3>
                                <p className="mt-1 text-sm text-slate-300">
                                    {menuImportJob.summary?.products ?? 0} produtos · {menuImportJob.summary?.categories ?? 0} categorias · {menuImportJob.summary?.groups ?? 0} grupos de complementos
                                </p>
                                <p className="mt-3 text-xs text-slate-400">Esta janela fechará automaticamente em 5 segundos.</p>
                            </div>
                        ) : menuImportJob.status === 'failed' ? (
                            <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4">
                                <div className="flex items-center gap-3 text-rose-300">
                                    <AlertCircle className="h-7 w-7 shrink-0" />
                                    <h3 className="font-bold">Não foi possível concluir a importação</h3>
                                </div>
                                <p className="mt-2 text-sm text-slate-300">{menuImportErrorMessage(menuImportJob.error)}</p>
                                {isMenuImportForbidden(menuImportJob.error) && (
                                    <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/30 p-3">
                                        <p className="text-sm text-slate-300">
                                            Se você tiver uma planilha, importe os produtos por CSV. Fotos e complementos precisam ser adicionados separadamente.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                window.localStorage.removeItem('coelhopdv.menu-import.job-id');
                                                setMenuImportJob(null);
                                                setMenuImportUrl('');
                                                setMenuImportModalOpen(false);
                                                productsCsvInputRef.current?.click();
                                            }}
                                            className="mt-3 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-violet-500"
                                        >
                                            Importar produtos por CSV
                                        </button>
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuImportJob(null);
                                        setMenuImportUrl('');
                                        setMenuImportError('');
                                        window.localStorage.removeItem('coelhopdv.menu-import.job-id');
                                    }}
                                    className="mt-4 rounded-lg border border-white/10 px-3 py-2 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
                                >
                                    Tentar outro cardápio
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="rounded-xl border border-blue-400/20 bg-blue-400/10 p-3 text-sm text-blue-100">
                                    O processo continua no servidor. Você pode fechar esta janela ou sair desta página.
                                </div>
                                <ol className="space-y-3" aria-live="polite">
                                    {MENU_IMPORT_STEPS.map((step, index) => {
                                        const isDone = index < currentImportStep || menuImportJob.status === 'completed';
                                        const isCurrent = index === currentImportStep && menuImportJob.status !== 'completed';
                                        return (
                                            <li key={step.key} className={`flex gap-3 rounded-xl border p-3 transition-colors ${isCurrent ? 'border-blue-400/30 bg-blue-400/10' : 'border-white/[0.07] bg-white/[0.03]'}`}>
                                                <span className="mt-0.5 shrink-0">
                                                    {isDone ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : isCurrent ? <LoaderCircle className="h-5 w-5 animate-spin text-blue-300" /> : <Circle className="h-5 w-5 text-slate-600" />}
                                                </span>
                                                <span>
                                                    <span className={`block text-sm font-bold ${isDone ? 'text-emerald-200' : isCurrent ? 'text-white' : 'text-slate-500'}`}>{step.label}</span>
                                                    {isCurrent && <span className="mt-0.5 block text-xs text-slate-400">{menuImportJob.status === 'queued' ? step.description : menuImportJob.message || step.description}</span>}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ol>
                            </>
                        )}
                    </div>
                ) : (
                    <form onSubmit={startMenuImport} className="space-y-4">
                        <div>
                            <label htmlFor="menu-source-url" className="mb-1.5 block text-sm font-semibold text-slate-200">URL do cardápio</label>
                            <input
                                id="menu-source-url"
                                type="url"
                                required
                                value={menuImportUrl}
                                onChange={(event) => setMenuImportUrl(event.target.value)}
                                placeholder="https://www.ifood.com.br/delivery/sua-cidade/sua-loja/..."
                                className="w-full rounded-xl border border-white/10 bg-slate-800 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-400 focus:ring-4 focus:ring-violet-400/10"
                            />
                            <p className="mt-1.5 text-xs text-slate-400">Também aceita o endereço público de um cardápio próprio.</p>
                        </div>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
                            <input type="checkbox" checked={includeComplements} onChange={(event) => setIncludeComplements(event.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-500 bg-slate-800 text-violet-500 focus:ring-violet-400" />
                            <span>
                                <span className="block text-sm font-semibold text-slate-200">Obter complementos também</span>
                                <span className="mt-0.5 block text-xs text-slate-400">Inclui grupos, opções, preços adicionais e fotos disponíveis.</span>
                            </span>
                        </label>
                        {menuImportError && <p role="alert" className="rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-300">{menuImportError}</p>}
                        <button type="submit" disabled={menuImportSubmitting} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60">
                            {menuImportSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                            {menuImportSubmitting ? 'Colocando na fila…' : 'Obter produtos do cardápio'}
                        </button>
                    </form>
                )}
            </Modal>
        </AppLayout>
    );
}