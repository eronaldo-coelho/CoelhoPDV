import React, { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { ArrowLeft, ImagePlus, Upload } from 'lucide-react';

type ActionType = 'none' | 'product' | 'url' | 'whatsapp' | 'phone' | 'category';
type DisplayDevice = 'all' | 'mobile' | 'desktop';

interface ProductOption { id: number; name: string; price: number; }
interface CategoryOption { id: number; name: string; }
interface Props { products: ProductOption[]; categories: CategoryOption[]; }

const designConfig = {
    width: 1200,
    height: 400,
    rotation: 0,
    fit: 'cover',
    background: '#172554',
    overlay_opacity: 0,
    headline: '',
    subtitle: '',
    text_color: '#ffffff',
    font_size: 64,
    text_align: 'left',
    text_position: 'center',
    cta_label: '',
};

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';
const labelClass = 'mb-1.5 block text-xs font-bold text-slate-700';

export default function DigitalMenuBannerUpload({ products, categories }: Props) {
    const [title, setTitle] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [actionType, setActionType] = useState<ActionType>('none');
    const [targetProductId, setTargetProductId] = useState('');
    const [targetCategoryId, setTargetCategoryId] = useState('');
    const [targetUrl, setTargetUrl] = useState('');
    const [whatsappNumber, setWhatsappNumber] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [whatsappMessage, setWhatsappMessage] = useState('');
    const [actionLabel, setActionLabel] = useState('');
    const [displayDevice, setDisplayDevice] = useState<DisplayDevice>('all');
    const [sortOrder, setSortOrder] = useState(0);
    const [startsAt, setStartsAt] = useState('');
    const [endsAt, setEndsAt] = useState('');
    const [isActive, setIsActive] = useState(true);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!file) {
            setPreviewUrl(null);
            return;
        }
        const objectUrl = URL.createObjectURL(file);
        setPreviewUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [file]);

    const selectFile = (event: React.ChangeEvent<HTMLInputElement>) => {
        const selected = event.target.files?.[0] ?? null;
        if (!selected) return;
        if (!selected.type.startsWith('image/')) {
            setErrors((previous) => ({ ...previous, banner: 'Selecione um arquivo de imagem válido.' }));
            return;
        }
        if (selected.size > 8 * 1024 * 1024) {
            setErrors((previous) => ({ ...previous, banner: 'A imagem deve ter no máximo 8 MB.' }));
            return;
        }
        setFile(selected);
        setErrors((previous) => ({ ...previous, banner: '' }));
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        if (!file) {
            setErrors({ banner: 'Escolha a imagem pronta que será exibida no cardápio.' });
            return;
        }
        setErrors({});
        setSaving(true);
        router.post('/cardapio-digital/banners', {
            title,
            banner: file,
            source_image: file,
            sort_order: sortOrder,
            is_active: isActive,
            action_type: actionType,
            target_product_id: targetProductId || null,
            target_category_id: targetCategoryId || null,
            target_url: targetUrl || null,
            whatsapp_number: whatsappNumber || null,
            phone_number: phoneNumber || null,
            action_label: actionLabel || null,
            whatsapp_message: whatsappMessage || null,
            display_device: displayDevice,
            starts_at: startsAt || null,
            ends_at: endsAt || null,
            design_config: designConfig,
        }, {
            forceFormData: true,
            preserveScroll: true,
            onError: (validationErrors) => setErrors(validationErrors as Record<string, string>),
            onSuccess: () => router.visit('/cardapio-digital/banners'),
            onFinish: () => setSaving(false),
        });
    };

    return (
        <AppLayout title="Enviar banner pronto">
            <Head title="Enviar banner pronto — Cardápio Digital" />
            <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-12">
                <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <div className="flex items-start gap-4"><div className="rounded-2xl bg-blue-50 p-3 text-blue-700"><Upload className="h-6 w-6" /></div><div><div className="mb-1 flex items-center gap-2 text-sm font-bold text-blue-700"><Link href="/cardapio-digital/banners" className="hover:underline">Banners</Link><span>/</span><span>Enviar</span></div><h1 className="text-2xl font-black tracking-tight text-slate-900">Enviar imagem pronta</h1><p className="mt-1 text-sm text-slate-500">Envie a arte pronta e configure apenas o que acontece quando o cliente tocar nela.</p></div></div>
                    <Link href="/cardapio-digital/banners" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft className="h-4 w-4" />Voltar aos banners</Link>
                </header>

                <aside className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><ImagePlus className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" /><div><p className="font-extrabold">Tamanho padrão recomendado: 1200 × 400 px</p><p className="mt-0.5 text-xs leading-relaxed text-amber-900">Proporção 3:1. Outros tamanhos também são aceitos; se a proporção for diferente, as bordas podem ser cortadas na faixa do cardápio. Use JPG, PNG ou WebP, até 8 MB.</p></div></aside>

                <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
                    <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div><h2 className="text-lg font-extrabold text-slate-900">Imagem do banner</h2><p className="mt-1 text-xs text-slate-500">Esta opção não altera a arte. Para criar textos, girar ou ajustar o enquadramento, use o Criador de arte.</p></div>
                        {previewUrl ? <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100" style={{ aspectRatio: '3 / 1' }}><img src={previewUrl} alt="Prévia do banner pronto" className="h-full w-full object-cover" /></div> : <label className="flex aspect-[3/1] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 transition hover:border-blue-400 hover:bg-blue-50/50"><Upload className="mb-2 h-7 w-7 text-blue-600" /><span className="text-sm font-bold">Escolher imagem do dispositivo</span><span className="mt-1 text-xs">Tamanho recomendado 1200 × 400 px</span><input type="file" accept="image/*" onChange={selectFile} className="sr-only" /></label>}
                        {previewUrl && <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Upload className="h-4 w-4" />Trocar imagem<input type="file" accept="image/*" onChange={selectFile} className="sr-only" /></label>}
                        {file && <p className="text-xs text-slate-500">{file.name} · {(file.size / (1024 * 1024)).toFixed(2)} MB</p>}
                        {errors.banner && <p className="text-xs font-medium text-rose-600">{errors.banner}</p>}
                        <div><label className={labelClass}>Nome interno *</label><input value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} maxLength={120} placeholder="Ex.: Promoção de aniversário" />{errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}</div>
                    </section>

                    <section className="space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div><h2 className="text-lg font-extrabold text-slate-900">O que acontece ao tocar?</h2><p className="mt-1 text-xs text-slate-500">Escolha um destino para o cliente. Sem ação, a imagem ficará apenas informativa.</p></div>
                        <div><label className={labelClass}>Ação do banner</label><select value={actionType} onChange={(event) => setActionType(event.target.value as ActionType)} className={fieldClass}><option value="none">Nenhuma ação</option><option value="product">Abrir produto do cardápio</option><option value="category">Ver categoria do cardápio</option><option value="url">Abrir um site ou promoção</option><option value="whatsapp">Abrir conversa no WhatsApp</option><option value="phone">Ligar para a loja</option></select></div>
                        {actionType === 'product' && <div><label className={labelClass}>Produto</label><select value={targetProductId} onChange={(event) => setTargetProductId(event.target.value)} className={fieldClass}><option value="">Selecione um produto</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · R$ {product.price.toFixed(2).replace('.', ',')}</option>)}</select>{errors.target_product_id && <p className="mt-1 text-xs text-rose-600">{errors.target_product_id}</p>}</div>}
                        {actionType === 'category' && <div><label className={labelClass}>Categoria</label><select value={targetCategoryId} onChange={(event) => setTargetCategoryId(event.target.value)} className={fieldClass}><option value="">Selecione uma categoria</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{errors.target_category_id && <p className="mt-1 text-xs text-rose-600">{errors.target_category_id}</p>}</div>}
                        {actionType === 'url' && <div><label className={labelClass}>Link seguro (http/https)</label><input type="url" value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} className={fieldClass} placeholder="https://sualoja.com/promocao" />{errors.target_url && <p className="mt-1 text-xs text-rose-600">{errors.target_url}</p>}</div>}
                        {actionType === 'whatsapp' && <><div><label className={labelClass}>WhatsApp com DDD</label><input value={whatsappNumber} onChange={(event) => setWhatsappNumber(event.target.value)} className={fieldClass} placeholder="5511999999999" />{errors.whatsapp_number && <p className="mt-1 text-xs text-rose-600">{errors.whatsapp_number}</p>}</div><div><label className={labelClass}>Mensagem inicial (opcional)</label><textarea rows={2} value={whatsappMessage} onChange={(event) => setWhatsappMessage(event.target.value)} className={fieldClass} maxLength={500} placeholder="Olá! Vi a promoção no cardápio..." /></div></>}
                        {actionType === 'phone' && <div><label className={labelClass}>Telefone da loja</label><input value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} className={fieldClass} placeholder="(11) 3333-4444" />{errors.phone_number && <p className="mt-1 text-xs text-rose-600">{errors.phone_number}</p>}</div>}
                        {actionType !== 'none' && <div><label className={labelClass}>Texto do botão (opcional)</label><input value={actionLabel} onChange={(event) => setActionLabel(event.target.value)} className={fieldClass} maxLength={80} placeholder="Ex.: Peça agora" /></div>}
                        <div className="grid grid-cols-2 gap-3"><div><label className={labelClass}>Exibir em</label><select value={displayDevice} onChange={(event) => setDisplayDevice(event.target.value as DisplayDevice)} className={fieldClass}><option value="all">Todos os dispositivos</option><option value="mobile">Somente celular</option><option value="desktop">Somente computador</option></select></div><div><label className={labelClass}>Ordem inicial</label><input type="number" min={0} value={sortOrder} onChange={(event) => setSortOrder(Number(event.target.value) || 0)} className={fieldClass} /></div></div>
                        <div className="grid grid-cols-2 gap-3"><div><label className={labelClass}>Começa em (opcional)</label><input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} className={fieldClass} /></div><div><label className={labelClass}>Termina em (opcional)</label><input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} className={fieldClass} /></div></div>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"><input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} className="h-4 w-4 accent-blue-600" /><span className="text-sm font-bold text-slate-700">Ativo no cardápio digital</span></label>
                        {errors.ends_at && <p className="text-xs text-rose-600">{errors.ends_at}</p>}
                        <div className="flex w-full flex-col-reverse gap-2 border-t border-slate-100 pt-4"><Link href="/cardapio-digital/banners" className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-center text-sm font-bold text-slate-600 hover:bg-slate-50">Cancelar</Link><button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">Salvar</button></div>
                    </section>
                </form>
            </div>
        </AppLayout>
    );
}
