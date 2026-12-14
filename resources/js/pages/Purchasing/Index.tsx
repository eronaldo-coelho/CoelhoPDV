import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { FilePlus2, PackageCheck, Plus, ReceiptText, Truck, UserRound } from 'lucide-react';
import AppLayout from '../../components/AppLayout';

interface Supplier { id: number; name: string; document: string | null; phone: string | null; email: string | null; notes: string | null; is_active: boolean }
interface Product { id: number; name: string; sku: string | null; stock_quantity: number; cost_price: number }
interface PurchaseItem { id: number; product_id: number; quantity: number; unit_cost: number; total_cost: number; product?: { name: string } }
interface Purchase { id: number; supplier_id: number; document_number: string | null; purchased_at: string; status: 'draft' | 'received'; total: number; received_at: string | null; supplier: { name: string }; items: PurchaseItem[]; user?: { name: string } | null }
interface Paginator<T> { data: T[]; current_page: number; last_page: number; prev_page_url: string | null; next_page_url: string | null }
interface Props { suppliers: Supplier[]; products: Product[]; purchases: Paginator<Purchase> }
interface PurchaseLine { product_id: string; quantity: string; unit_cost: string }
const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function PurchasingIndex({ suppliers = [], products = [], purchases }: Props) {
    const [supplierEditing, setSupplierEditing] = useState<Supplier | null>(null);
    const [supplierName, setSupplierName] = useState('');
    const [supplierPhone, setSupplierPhone] = useState('');
    const [supplierDocument, setSupplierDocument] = useState('');
    const [supplierEmail, setSupplierEmail] = useState('');
    const [supplierActive, setSupplierActive] = useState(true);
    const [supplierProcessing, setSupplierProcessing] = useState(false);
    const [supplierId, setSupplierId] = useState('');
    const [documentNumber, setDocumentNumber] = useState('');
    const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
    const [lines, setLines] = useState<PurchaseLine[]>([{ product_id: '', quantity: '1', unit_cost: '' }]);
    const [purchaseProcessing, setPurchaseProcessing] = useState(false);

    const clearSupplier = () => { setSupplierEditing(null); setSupplierName(''); setSupplierPhone(''); setSupplierDocument(''); setSupplierEmail(''); setSupplierActive(true); };
    const editSupplier = (supplier: Supplier) => { setSupplierEditing(supplier); setSupplierName(supplier.name); setSupplierPhone(supplier.phone ?? ''); setSupplierDocument(supplier.document ?? ''); setSupplierEmail(supplier.email ?? ''); setSupplierActive(supplier.is_active); };
    const saveSupplier = (event: React.FormEvent) => {
        event.preventDefault();
        setSupplierProcessing(true);
        const payload = { name: supplierName, phone: supplierPhone || null, document: supplierDocument || null, email: supplierEmail || null, notes: supplierEditing?.notes ?? null, is_active: supplierActive };
        const done = () => { setSupplierProcessing(false); clearSupplier(); };
        if (supplierEditing) router.put(`/compras/fornecedores/${supplierEditing.id}`, payload, { onFinish: done });
        else router.post('/compras/fornecedores', payload, { onFinish: done });
    };

    const setLine = (index: number, field: keyof PurchaseLine, value: string) => setLines((current) => current.map((line, lineIndex) => lineIndex === index ? { ...line, [field]: value } : line));
    const submitPurchase = (event: React.FormEvent) => {
        event.preventDefault();
        setPurchaseProcessing(true);
        router.post('/compras', { supplier_id: supplierId, document_number: documentNumber || null, purchased_at: purchaseDate, items: lines.map((line) => ({ product_id: Number(line.product_id), quantity: Number(line.quantity), unit_cost: Number(line.unit_cost.replace(',', '.')) })) }, {
            onSuccess: () => { setDocumentNumber(''); setLines([{ product_id: '', quantity: '1', unit_cost: '' }]); },
            onFinish: () => setPurchaseProcessing(false),
        });
    };

    return (
        <AppLayout title="Compras / Fornecedores">
            <Head title="Compras e Fornecedores - CoelhoPDV" />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
                <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
                    <form onSubmit={submitPurchase} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center gap-2"><FilePlus2 className="h-5 w-5 text-violet-600" /><h2 className="font-bold text-slate-900 dark:text-white">Nova entrada de compra</h2></div>
                        <div className="grid gap-3 sm:grid-cols-3">
                            <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 sm:col-span-1">Fornecedor<select required value={supplierId} onChange={(event) => setSupplierId(event.target.value)} className={inputClass}><option value="">Selecione</option>{suppliers.filter((supplier) => supplier.is_active).map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
                            <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Número da nota/documento<input maxLength={80} value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} className={inputClass} placeholder="Opcional" /></label>
                            <label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Data da compra<input required type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} className={inputClass} /></label>
                        </div>
                        <div className="space-y-3">
                            <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Itens do documento</h3><button type="button" onClick={() => setLines((current) => [...current, { product_id: '', quantity: '1', unit_cost: '' }])} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><Plus className="h-3.5 w-3.5" />Adicionar item</button></div>
                            {lines.map((line, index) => <div key={index} className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:grid-cols-[minmax(0,1fr)_100px_140px_auto] dark:border-slate-800 dark:bg-slate-950/40">
                                <label className="space-y-1 text-xs font-semibold text-slate-500">Produto<select required value={line.product_id} onChange={(event) => { const selected = products.find((product) => String(product.id) === event.target.value); setLine(index, 'product_id', event.target.value); if (selected && !line.unit_cost) setLine(index, 'unit_cost', String(selected.cost_price ?? 0)); }} className={inputClass}><option value="">Selecione o produto</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}{product.sku ? ` · ${product.sku}` : ''} (estoque {product.stock_quantity})</option>)}</select></label>
                                <label className="space-y-1 text-xs font-semibold text-slate-500">Quantidade<input required type="number" min="1" step="1" value={line.quantity} onChange={(event) => setLine(index, 'quantity', event.target.value)} className={inputClass} /></label>
                                <label className="space-y-1 text-xs font-semibold text-slate-500">Custo unitário<input required type="number" min="0" step="0.0001" value={line.unit_cost} onChange={(event) => setLine(index, 'unit_cost', event.target.value)} className={inputClass} /></label>
                                <button type="button" disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))} className="self-end rounded-lg px-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-30 dark:hover:bg-rose-950/30">Remover</button>
                            </div>)}
                        </div>
                        <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800"><p className="text-xs text-slate-500">Rascunhos não alteram o estoque nem o custo atual do produto.</p><button disabled={purchaseProcessing} className="inline-flex w-full items-center justify-center rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-60">Salvar</button></div>
                    </form>

                    <form onSubmit={saveSupplier} className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><UserRound className="h-5 w-5 text-violet-600" /><h2 className="font-bold text-slate-900 dark:text-white">{supplierEditing ? 'Editar fornecedor' : 'Novo fornecedor'}</h2></div>{supplierEditing && <button type="button" onClick={clearSupplier} className="text-xs font-bold text-slate-500">Cancelar</button>}</div>
                        <label className="block space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Nome<input required maxLength={150} value={supplierName} onChange={(event) => setSupplierName(event.target.value)} className={inputClass} /></label>
                        <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Telefone<input value={supplierPhone} onChange={(event) => setSupplierPhone(event.target.value)} className={inputClass} /></label><label className="space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Documento<input value={supplierDocument} onChange={(event) => setSupplierDocument(event.target.value)} className={inputClass} /></label></div>
                        <label className="block space-y-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">E-mail<input type="email" value={supplierEmail} onChange={(event) => setSupplierEmail(event.target.value)} className={inputClass} /></label>
                        {supplierEditing && <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300"><input type="checkbox" checked={supplierActive} onChange={(event) => setSupplierActive(event.target.checked)} />Fornecedor ativo</label>}
                        <button disabled={supplierProcessing} className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700 disabled:opacity-60 dark:bg-white dark:text-slate-900">Salvar</button>
                        <div className="border-t border-slate-100 pt-3 dark:border-slate-800"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Fornecedores</p><div className="max-h-52 space-y-2 overflow-auto">{suppliers.map((supplier) => <div key={supplier.id} className="flex items-center justify-between gap-2 text-xs"><span className={`truncate ${supplier.is_active ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400 line-through'}`}>{supplier.name}</span><div className="flex shrink-0 gap-2"><button type="button" onClick={() => editSupplier(supplier)} className="font-bold text-violet-600">Editar</button>{supplier.is_active && <button type="button" onClick={() => { if (window.confirm(`Desativar ${supplier.name}?`)) router.delete(`/compras/fornecedores/${supplier.id}`); }} className="font-bold text-rose-600">Desativar</button>}</div></div>)}</div></div>
                    </form>
                </div>

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800"><div><h2 className="font-bold text-slate-900 dark:text-white">Documentos de entrada</h2><p className="mt-1 text-xs text-slate-500">Receber uma compra é idempotente: reenvios não duplicam estoque.</p></div><Truck className="h-5 w-5 text-slate-400" /></div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {purchases.data.map((purchase) => <article key={purchase.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="font-bold text-slate-900 dark:text-white">{purchase.document_number || `Entrada #${purchase.id}`}</p><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${purchase.status === 'received' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'}`}>{purchase.status === 'received' ? 'Recebida' : 'Rascunho'}</span></div><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{purchase.supplier.name} · {new Date(`${purchase.purchased_at}T12:00:00`).toLocaleDateString('pt-BR')} · {purchase.items.length} produto(s)</p><p className="mt-1 text-xs text-slate-500">{purchase.items.map((item) => `${item.quantity}× ${item.product?.name ?? 'Produto'}`).join(' · ')}</p></div>
                            <div className="flex items-center gap-4"><p className="font-extrabold tabular-nums text-slate-900 dark:text-white">{money(purchase.total)}</p>{purchase.status === 'draft' && <button type="button" onClick={() => { if (window.confirm(`Receber entrada ${purchase.document_number || `#${purchase.id}`}? O estoque e o custo serão atualizados.`)) router.post(`/compras/${purchase.id}/receber`); }} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"><PackageCheck className="h-4 w-4" />Receber</button>}</div>
                        </article>)}
                        {purchases.data.length === 0 && <p className="px-5 py-12 text-center text-sm text-slate-500">Nenhuma entrada registrada.</p>}
                    </div>
                    <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">{purchases.prev_page_url && <Link href={purchases.prev_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Anterior</Link>}{purchases.next_page_url && <Link href={purchases.next_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Próxima</Link>}</div>
                </section>
            </div>
        </AppLayout>
    );
}
