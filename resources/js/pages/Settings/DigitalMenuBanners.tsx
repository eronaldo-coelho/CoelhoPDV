import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    Check,
    ExternalLink,
    ImagePlus,
    MonitorSmartphone,
    Pencil,
    Plus,
    Smartphone,
    Sparkles,
    Trash2,
    Upload,
    X,
} from 'lucide-react';

type ActionType = 'none' | 'product' | 'url' | 'whatsapp' | 'phone' | 'category';
type FitMode = 'cover' | 'contain' | 'stretch';
type TextAlign = 'left' | 'center' | 'right';
type TextPosition = 'top' | 'center' | 'bottom';
type DisplayDevice = 'all' | 'mobile' | 'desktop';

interface DesignConfig {
    width: number;
    height: number;
    rotation: number;
    fit: FitMode;
    background: string;
    overlay_opacity: number;
    headline: string;
    subtitle: string;
    text_color: string;
    font_size: number;
    text_align: TextAlign;
    text_position: TextPosition;
    cta_label: string;
}

interface Banner {
    id: number;
    title: string;
    image_url: string;
    source_image_url: string | null;
    sort_order: number;
    is_active: boolean;
    action_type: ActionType;
    target_product_id: number | null;
    target_category_id: number | null;
    target_url: string | null;
    whatsapp_number: string | null;
    phone_number: string | null;
    action_label: string | null;
    whatsapp_message: string | null;
    display_device: DisplayDevice;
    starts_at: string | null;
    ends_at: string | null;
    design_config: DesignConfig | null;
}

interface ProductOption {
    id: number;
    name: string;
    price: number;
}

interface CategoryOption {
    id: number;
    name: string;
}

interface Props {
    banners?: Banner[];
    products: ProductOption[];
    categories: CategoryOption[];
    banner?: Banner | null;
    creatorMode?: boolean;
}

const DEFAULT_DESIGN: DesignConfig = {
    width: 1200,
    height: 400,
    rotation: 0,
    fit: 'cover',
    background: '#172554',
    overlay_opacity: 0.18,
    headline: 'Uma oferta especial para você',
    subtitle: 'Peça agora pelo nosso cardápio digital',
    text_color: '#ffffff',
    font_size: 64,
    text_align: 'left',
    text_position: 'center',
    cta_label: 'Peça agora',
};

const emptyForm = () => ({
    title: '',
    is_active: true,
    action_type: 'none' as ActionType,
    target_product_id: '',
    target_category_id: '',
    target_url: '',
    whatsapp_number: '',
    phone_number: '',
    action_label: '',
    whatsapp_message: '',
    display_device: 'all' as DisplayDevice,
    starts_at: '',
    ends_at: '',
    sort_order: 0,
});

type BannerForm = ReturnType<typeof emptyForm>;

function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Não foi possível carregar a imagem selecionada.'));
        image.src = src;
    });
}

function drawArtwork(canvas: HTMLCanvasElement, design: DesignConfig, source: HTMLImageElement | null): void {
    const context = canvas.getContext('2d');
    if (!context) return;

    canvas.width = design.width;
    canvas.height = design.height;
    context.fillStyle = design.background;
    context.fillRect(0, 0, canvas.width, canvas.height);

    if (source) {
        context.save();
        context.translate(canvas.width / 2, canvas.height / 2);
        context.rotate((design.rotation * Math.PI) / 180);
        const scaleX = canvas.width / source.width;
        const scaleY = canvas.height / source.height;
        const scale = design.fit === 'cover' ? Math.max(scaleX, scaleY) : design.fit === 'contain' ? Math.min(scaleX, scaleY) : 0;
        const drawWidth = design.fit === 'stretch' ? canvas.width : source.width * scale;
        const drawHeight = design.fit === 'stretch' ? canvas.height : source.height * scale;
        context.drawImage(source, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
        context.restore();
    }

    if (design.overlay_opacity > 0) {
        context.fillStyle = `rgba(0, 0, 0, ${design.overlay_opacity})`;
        context.fillRect(0, 0, canvas.width, canvas.height);
    }

    const margin = Math.round(canvas.width * 0.075);
    const textX = design.text_align === 'left' ? margin : design.text_align === 'right' ? canvas.width - margin : canvas.width / 2;
    const textWidth = canvas.width - margin * 2;
    const blockHeight = design.font_size * (design.subtitle ? 2.45 : 1.35) + (design.cta_label ? design.font_size * 1.2 : 0);
    const blockTop = design.text_position === 'top'
        ? margin
        : design.text_position === 'bottom'
            ? canvas.height - margin - blockHeight
            : (canvas.height - blockHeight) / 2;
    const align = design.text_align;

    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillStyle = design.text_color;
    context.shadowColor = 'rgba(0, 0, 0, 0.35)';
    context.shadowBlur = 12;
    context.shadowOffsetY = 2;
    context.font = `800 ${design.font_size}px Arial, sans-serif`;
    const headlineLines = wrapText(context, design.headline, textWidth);
    let y = blockTop;
    headlineLines.slice(0, 2).forEach((line) => {
        context.fillText(line, textX, y);
        y += design.font_size * 1.15;
    });

    if (design.subtitle) {
        context.font = `500 ${Math.max(20, Math.round(design.font_size * 0.38))}px Arial, sans-serif`;
        wrapText(context, design.subtitle, textWidth).slice(0, 2).forEach((line) => {
            context.fillText(line, textX, y + 6);
            y += design.font_size * 0.52;
        });
    }

    if (design.cta_label) {
        const ctaY = Math.min(canvas.height - margin - design.font_size * 0.9, y + design.font_size * 0.35);
        context.font = `700 ${Math.max(18, Math.round(design.font_size * 0.32))}px Arial, sans-serif`;
        const labelWidth = context.measureText(design.cta_label).width;
        const pillWidth = labelWidth + 36;
        const pillHeight = Math.max(42, design.font_size * 0.62);
        const pillX = align === 'left' ? textX : align === 'right' ? textX - pillWidth : textX - pillWidth / 2;
        context.shadowBlur = 0;
        context.fillStyle = '#ffffff';
        roundRect(context, pillX, ctaY, pillWidth, pillHeight, pillHeight / 2);
        context.fill();
        context.fillStyle = '#111827';
        context.textBaseline = 'middle';
        context.fillText(design.cta_label, pillX + pillWidth / 2, ctaY + pillHeight / 2);
    }
    context.restore();
}

function wrapText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';

    words.forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (line && context.measureText(next).width > maxWidth) {
            lines.push(line);
            line = word;
        } else {
            line = next;
        }
    });
    if (line) lines.push(line);
    return lines;
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
}

function canvasFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (!blob) {
                reject(new Error('Não foi possível gerar a imagem do banner.'));
                return;
            }
            resolve(new File([blob], name, { type: 'image/png' }));
        }, 'image/png');
    });
}

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';
const labelClass = 'mb-1.5 block text-xs font-bold text-slate-700';

export default function DigitalMenuBanners({ banners = [], products, categories, banner = null, creatorMode = true }: Props) {
    const orderedBanners = useMemo(() => [...banners].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id), [banners]);
    const [editing, setEditing] = useState<Banner | null>(null);
    const [editorOpen, setEditorOpen] = useState(creatorMode);
    const [form, setForm] = useState<BannerForm>(emptyForm);
    const [design, setDesign] = useState<DesignConfig>(DEFAULT_DESIGN);
    const [sourceUrl, setSourceUrl] = useState<string | null>(null);
    const [sourceFile, setSourceFile] = useState<File | null>(null);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState<string | null>(null);
    const previewCanvas = useRef<HTMLCanvasElement>(null);
    const baseCanvas = useRef<HTMLCanvasElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);

    useEffect(() => {
        let cancelled = false;
        const updatePreview = async () => {
            if (!previewCanvas.current) return;
            try {
                const image = sourceUrl ? await loadImage(sourceUrl) : null;
                if (!cancelled && previewCanvas.current) drawArtwork(previewCanvas.current, design, image);
            } catch (error) {
                if (!cancelled) setErrors((previous) => ({ ...previous, image: (error as Error).message }));
            }
        };
        void updatePreview();
        return () => { cancelled = true; };
    }, [sourceUrl, design]);

    const updateForm = <K extends keyof BannerForm>(key: K, value: BannerForm[K]) => {
        setForm((previous) => ({ ...previous, [key]: value }));
    };

    const updateDesign = <K extends keyof DesignConfig>(key: K, value: DesignConfig[K]) => {
        setDesign((previous) => ({ ...previous, [key]: value }));
    };

    const startNew = () => {
        setEditorOpen(true);
        setEditing(null);
        setForm({ ...emptyForm(), sort_order: orderedBanners.length });
        setDesign(DEFAULT_DESIGN);
        setSourceUrl(null);
        setSourceFile(null);
        setErrors({});
        setNotice(null);
    };

    const startEdit = (banner: Banner) => {
        setEditorOpen(true);
        setEditing(banner);
        setForm({
            ...emptyForm(),
            title: banner.title,
            is_active: banner.is_active,
            action_type: banner.action_type,
            target_product_id: banner.target_product_id ? String(banner.target_product_id) : '',
            target_category_id: banner.target_category_id ? String(banner.target_category_id) : '',
            target_url: banner.target_url ?? '',
            whatsapp_number: banner.whatsapp_number ?? '',
            phone_number: banner.phone_number ?? '',
            action_label: banner.action_label ?? '',
            whatsapp_message: banner.whatsapp_message ?? '',
            display_device: banner.display_device,
            starts_at: banner.starts_at?.slice(0, 16) ?? '',
            ends_at: banner.ends_at?.slice(0, 16) ?? '',
            sort_order: banner.sort_order,
        });
        setDesign(banner.design_config ?? DEFAULT_DESIGN);
        setSourceUrl(banner.source_image_url ?? banner.image_url);
        setSourceFile(null);
        setErrors({});
        setNotice(null);
    };

    useEffect(() => {
        if (banner) startEdit(banner);
    }, [banner]);

    const handleImage = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setErrors((previous) => ({ ...previous, image: 'Selecione um arquivo de imagem válido.' }));
            return;
        }
        if (file.size > 8 * 1024 * 1024) {
            setErrors((previous) => ({ ...previous, image: 'A imagem deve ter no máximo 8 MB.' }));
            return;
        }
        setSourceFile(file);
        setSourceUrl(URL.createObjectURL(file));
        setErrors((previous) => ({ ...previous, image: '' }));
    };

    const saveBanner = async (event: React.FormEvent) => {
        event.preventDefault();
        setErrors({});
        setNotice(null);
        if (!form.title.trim()) {
            setErrors({ title: 'Informe um nome para identificar o banner.' });
            return;
        }
        setSaving(true);
        try {
            const outputCanvas = document.createElement('canvas');
            const sourceImage = sourceUrl ? await loadImage(sourceUrl) : null;
            drawArtwork(outputCanvas, design, sourceImage);
            const finalBanner = await canvasFile(outputCanvas, 'banner-cardapio.png');
            let originalImage = sourceFile;

            if (!sourceUrl && !originalImage) {
                if (!baseCanvas.current) throw new Error('Não foi possível preparar a imagem original.');
                baseCanvas.current.width = design.width;
                baseCanvas.current.height = design.height;
                const context = baseCanvas.current.getContext('2d');
                if (!context) throw new Error('Não foi possível preparar a imagem original.');
                context.fillStyle = design.background;
                context.fillRect(0, 0, design.width, design.height);
                originalImage = await canvasFile(baseCanvas.current, 'fundo-banner.png');
            }

            const payload = {
                ...form,
                target_product_id: form.target_product_id || null,
                target_category_id: form.target_category_id || null,
                target_url: form.target_url || null,
                whatsapp_number: form.whatsapp_number || null,
                phone_number: form.phone_number || null,
                action_label: form.action_label || design.cta_label || null,
                whatsapp_message: form.whatsapp_message || null,
                starts_at: form.starts_at || null,
                ends_at: form.ends_at || null,
                design_config: design,
                banner: finalBanner,
                ...(originalImage ? { source_image: originalImage } : {}),
            };
            const url = editing
                ? `/cardapio-digital/banners/${editing.id}`
                : '/cardapio-digital/banners';

            router.post(url, editing ? { ...payload, _method: 'put' } : payload, {
                forceFormData: true,
                preserveScroll: true,
                onError: (validationErrors) => setErrors(validationErrors as Record<string, string>),
                onSuccess: () => {
                    router.visit('/cardapio-digital/banners');
                },
                onFinish: () => setSaving(false),
            });
        } catch (error) {
            setErrors({ image: (error as Error).message || 'Não foi possível preparar o banner.' });
            setSaving(false);
        }
    };

    const moveBanner = (index: number, direction: -1 | 1) => {
        const next = [...orderedBanners];
        const destination = index + direction;
        if (destination < 0 || destination >= next.length) return;
        [next[index], next[destination]] = [next[destination], next[index]];
        router.patch('/cardapio-digital/banners/ordem', {
            banner_ids: next.map((banner) => banner.id),
        }, { preserveScroll: true });
    };

    const removeBanner = (banner: Banner) => {
        if (!window.confirm(`Remover o banner “${banner.title}” do cardápio?`)) return;
        router.delete(`/cardapio-digital/banners/${banner.id}`, { preserveScroll: true });
    };

    return (
        <AppLayout title="Banners do Cardápio Digital">
            <Head title={`${editing ? 'Editar banner' : 'Criador de banners'} — Cardápio Digital`} />
            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 pb-12">
                <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <div className="flex items-start gap-4">
                        <div className="rounded-2xl bg-blue-50 p-3 text-blue-700"><ImagePlus className="h-6 w-6" /></div>
                        <div>
                            <div className="mb-1 flex items-center gap-2 text-sm font-bold text-blue-700"><Link href="/cardapio-digital/banners" className="hover:underline">Banners</Link><span>/</span><span>{editing ? 'Editar' : 'Criar arte'}</span></div>
                            <h1 className="text-2xl font-black tracking-tight text-slate-900">{editing ? 'Editar banner' : 'Criador de banners'}</h1>
                            <p className="mt-1 max-w-2xl text-sm text-slate-500">Monte sua arte e configure o destino do clique em uma página própria.</p>
                        </div>
                    </div>
                    <Link href="/cardapio-digital/banners" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"><ArrowLeft className="h-4 w-4" />Voltar aos banners</Link>
                </header>

                <aside className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-950"><Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" /><div><p className="font-extrabold">Tamanho padrão recomendado: 1200 × 400 px</p><p className="mt-0.5 text-xs leading-relaxed text-blue-800">Proporção 3:1. Você pode alterar largura e altura abaixo; use o padrão para evitar cortes na faixa de destaque.</p></div></aside>

                <div className={`grid gap-6 ${creatorMode ? 'grid-cols-1' : 'xl:grid-cols-[minmax(0,1fr)_minmax(440px,0.95fr)]'}`}>
                    {!creatorMode && <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div className="mb-5 flex items-center justify-between gap-3">
                            <div><h2 className="text-lg font-extrabold text-slate-900">Sua vitrine</h2><p className="text-xs text-slate-500">Os banners ativos aparecem na ordem definida aqui.</p></div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{orderedBanners.length} {orderedBanners.length === 1 ? 'banner' : 'banners'}</span>
                        </div>
                        {orderedBanners.length === 0 ? (
                            <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                                <div className="mb-3 rounded-2xl bg-white p-4 text-blue-600 shadow-sm"><Sparkles className="h-7 w-7" /></div>
                                <h3 className="font-bold text-slate-800">Sua vitrine ainda está vazia</h3>
                                <p className="mt-1 max-w-sm text-sm text-slate-500">Adicione uma foto ou crie uma arte com texto, cores e chamada para ação.</p>
                                <button type="button" onClick={startNew} className="mt-4 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white">Criar primeiro banner</button>
                            </div>
                        ) : (
                            <ol className="space-y-3">
                                {orderedBanners.map((banner, index) => (
                                    <li key={banner.id} className={`overflow-hidden rounded-2xl border ${editing?.id === banner.id ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200'}`}>
                                        <div className="grid grid-cols-[112px_minmax(0,1fr)] sm:grid-cols-[160px_minmax(0,1fr)]">
                                            <div className="relative min-h-28 bg-slate-100">
                                                <img src={banner.image_url} alt={banner.title} className="absolute inset-0 h-full w-full object-cover" />
                                                <span className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-xs font-black text-white">{index + 1}</span>
                                            </div>
                                            <div className="flex min-w-0 flex-col justify-between gap-3 p-3 sm:p-4">
                                                <div className="flex flex-wrap items-start justify-between gap-2">
                                                    <div className="min-w-0"><h3 className="truncate font-extrabold text-slate-900">{banner.title}</h3><p className="mt-1 text-xs text-slate-500">{actionLabel(banner.action_type)} · {deviceLabel(banner.display_device)}</p></div>
                                                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${banner.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{banner.is_active ? 'Ativo' : 'Pausado'}</span>
                                                </div>
                                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                    <button type="button" onClick={() => moveBanner(index, -1)} disabled={index === 0} title="Mover para cima" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                                                    <button type="button" onClick={() => moveBanner(index, 1)} disabled={index === orderedBanners.length - 1} title="Mover para baixo" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                                                    <button type="button" onClick={() => startEdit(banner)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" />Editar</button>
                                                    <button type="button" onClick={() => removeBanner(banner)} title="Remover banner" className="rounded-lg border border-rose-100 p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                                                </div>
                                            </div>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </section>}

                    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        {!editorOpen ? (
                            <div className="flex min-h-72 flex-col items-center justify-center text-center">
                                <div className="mb-3 rounded-2xl bg-slate-100 p-4 text-slate-500"><Pencil className="h-6 w-6" /></div>
                                <h2 className="font-extrabold text-slate-800">Editor de banners</h2>
                                <p className="mt-1 max-w-sm text-sm text-slate-500">Escolha um banner para editar ou crie um novo. Você pode ajustar a arte e configurar o destino do clique.</p>
                                <button type="button" onClick={startNew} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-700"><Plus className="h-4 w-4" />Começar agora</button>
                            </div>
                        ) : (
                            <form onSubmit={saveBanner} className="space-y-5">
                                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                                    <div><h2 className="text-lg font-extrabold text-slate-900">{editing ? 'Editar banner' : 'Criar banner'}</h2><p className="text-xs text-slate-500">A prévia é gerada como uma imagem pronta para o cardápio.</p></div>
                                    <button type="button" onClick={() => router.visit('/cardapio-digital/banners')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Fechar editor"><X className="h-5 w-5" /></button>
                                </div>

                                <div>
                                    <label className={labelClass}>Nome interno do banner *</label>
                                    <input value={form.title} onChange={(event) => updateForm('title', event.target.value)} className={fieldClass} placeholder="Ex.: Promoção de fim de semana" maxLength={120} />
                                    {errors.title && <p className="mt-1 text-xs font-medium text-rose-600">{errors.title}</p>}
                                </div>

                                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                                    <canvas ref={previewCanvas} className="block max-h-64 w-full object-contain" aria-label="Prévia do banner" />
                                    <canvas ref={baseCanvas} className="hidden" />
                                </div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <button type="button" onClick={() => fileInput.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Upload className="h-4 w-4" />{sourceUrl ? 'Trocar imagem de fundo' : 'Adicionar imagem de fundo à arte'}</button>
                                    <input ref={fileInput} type="file" accept="image/*" onChange={handleImage} className="hidden" />
                                    {sourceUrl && <button type="button" onClick={() => { setSourceUrl(null); setSourceFile(null); }} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" />Usar apenas fundo e texto</button>}
                                    {errors.image && <p className="w-full text-xs font-medium text-rose-600">{errors.image}</p>}
                                </div>

                                <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
                                    <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold text-slate-800">Arte e enquadramento</h3><span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Editor</span></div>
                                    <div className="grid grid-cols-2 gap-3">
                                            <div><label className={labelClass}>Largura (px)</label><input type="number" min={320} max={2400} value={design.width} onChange={(event) => updateDesign('width', Number(event.target.value) || 1200)} className={fieldClass} /></div>
                                            <div><label className={labelClass}>Altura (px)</label><input type="number" min={120} max={1600} value={design.height} onChange={(event) => updateDesign('height', Number(event.target.value) || 400)} className={fieldClass} /></div>
                                    </div>
                                    <div><label className={labelClass}>Enquadramento da imagem</label><select value={design.fit} onChange={(event) => updateDesign('fit', event.target.value as FitMode)} className={fieldClass}><option value="cover">Preencher e cortar bordas</option><option value="contain">Mostrar imagem inteira</option><option value="stretch">Esticar para caber</option></select></div>
                                    <div><label className={labelClass}>Rotação: {design.rotation}°</label><input type="range" min={-180} max={180} value={design.rotation} onChange={(event) => updateDesign('rotation', Number(event.target.value))} className="w-full accent-blue-600" /><div className="flex justify-between text-[10px] text-slate-400"><span>-180°</span><span>0°</span><span>180°</span></div></div>
                                    <div className="grid grid-cols-[1fr_auto] items-end gap-3"><div><label className={labelClass}>Cor de fundo</label><input value={design.background} onChange={(event) => updateDesign('background', event.target.value)} className={fieldClass} /></div><input type="color" aria-label="Selecionar cor de fundo" value={design.background} onChange={(event) => updateDesign('background', event.target.value)} className="h-11 w-12 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" /></div>
                                    <div><label className={labelClass}>Sombra sobre a imagem: {Math.round(design.overlay_opacity * 100)}%</label><input type="range" min={0} max={0.8} step={0.05} value={design.overlay_opacity} onChange={(event) => updateDesign('overlay_opacity', Number(event.target.value))} className="w-full accent-blue-600" /></div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><label className={labelClass}>Título da arte</label><input value={design.headline} onChange={(event) => updateDesign('headline', event.target.value)} className={fieldClass} maxLength={100} /></div>
                                        <div><label className={labelClass}>Texto complementar</label><input value={design.subtitle} onChange={(event) => updateDesign('subtitle', event.target.value)} className={fieldClass} maxLength={150} /></div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><label className={labelClass}>Tamanho do texto</label><input type="number" min={16} max={180} value={design.font_size} onChange={(event) => updateDesign('font_size', Number(event.target.value) || 64)} className={fieldClass} /></div>
                                        <div><label className={labelClass}>Texto da etiqueta</label><input value={design.cta_label} onChange={(event) => updateDesign('cta_label', event.target.value)} className={fieldClass} maxLength={40} placeholder="Ex.: Peça agora" /></div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-3">
                                        <div><label className={labelClass}>Alinhamento</label><select value={design.text_align} onChange={(event) => updateDesign('text_align', event.target.value as TextAlign)} className={fieldClass}><option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option></select></div>
                                        <div><label className={labelClass}>Posição do texto</label><select value={design.text_position} onChange={(event) => updateDesign('text_position', event.target.value as TextPosition)} className={fieldClass}><option value="top">Topo</option><option value="center">Centro</option><option value="bottom">Base</option></select></div>
                                        <div><label className={labelClass}>Cor do texto</label><input type="color" value={design.text_color} onChange={(event) => updateDesign('text_color', event.target.value)} className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1" /></div>
                                    </div>
                                </div>

                                <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
                                    <h3 className="text-sm font-extrabold text-slate-800">Ao tocar no banner</h3>
                                    <div><label className={labelClass}>Ação</label><select value={form.action_type} onChange={(event) => updateForm('action_type', event.target.value as ActionType)} className={fieldClass}><option value="none">Nenhuma ação</option><option value="product">Abrir produto do cardápio</option><option value="category">Ver categoria do cardápio</option><option value="url">Abrir um site ou promoção</option><option value="whatsapp">Abrir conversa no WhatsApp</option><option value="phone">Ligar para a loja</option></select></div>
                                    {form.action_type === 'product' && <div><label className={labelClass}>Produto</label><select value={form.target_product_id} onChange={(event) => updateForm('target_product_id', event.target.value)} className={fieldClass}><option value="">Selecione um produto</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · R$ {product.price.toFixed(2).replace('.', ',')}</option>)}</select>{errors.target_product_id && <p className="mt-1 text-xs text-rose-600">{errors.target_product_id}</p>}</div>}
                                    {form.action_type === 'category' && <div><label className={labelClass}>Categoria</label><select value={form.target_category_id} onChange={(event) => updateForm('target_category_id', event.target.value)} className={fieldClass}><option value="">Selecione uma categoria</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{errors.target_category_id && <p className="mt-1 text-xs text-rose-600">{errors.target_category_id}</p>}</div>}
                                    {form.action_type === 'url' && <div><label className={labelClass}>Link seguro (https://)</label><input type="url" value={form.target_url} onChange={(event) => updateForm('target_url', event.target.value)} className={fieldClass} placeholder="https://sualoja.com/promocao" />{errors.target_url && <p className="mt-1 text-xs text-rose-600">{errors.target_url}</p>}</div>}
                                    {form.action_type === 'whatsapp' && <><div><label className={labelClass}>Número do WhatsApp com DDD</label><input value={form.whatsapp_number} onChange={(event) => updateForm('whatsapp_number', event.target.value)} className={fieldClass} placeholder="5511999999999" /></div><div><label className={labelClass}>Mensagem inicial (opcional)</label><textarea rows={2} value={form.whatsapp_message} onChange={(event) => updateForm('whatsapp_message', event.target.value)} className={fieldClass} maxLength={500} placeholder="Olá! Vi a promoção no cardápio..." /></div></>}
                                    {form.action_type === 'phone' && <div><label className={labelClass}>Telefone da loja</label><input value={form.phone_number} onChange={(event) => updateForm('phone_number', event.target.value)} className={fieldClass} placeholder="(11) 3333-4444" /></div>}
                                    {form.action_type !== 'none' && <div><label className={labelClass}>Texto do botão (opcional)</label><input value={form.action_label} onChange={(event) => updateForm('action_label', event.target.value)} className={fieldClass} maxLength={80} placeholder={design.cta_label || 'Saiba mais'} /></div>}
                                </div>

                                <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
                                    <h3 className="text-sm font-extrabold text-slate-800">Exibição e período</h3>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><label className={labelClass}>Dispositivos</label><select value={form.display_device} onChange={(event) => updateForm('display_device', event.target.value as DisplayDevice)} className={fieldClass}><option value="all">Todos</option><option value="mobile">Somente celular</option><option value="desktop">Somente computador</option></select></div>
                                        <div><label className={labelClass}>Posição na fila</label><input type="number" min={0} value={form.sort_order} onChange={(event) => updateForm('sort_order', Number(event.target.value) || 0)} className={fieldClass} /></div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><label className={labelClass}>Começa em (opcional)</label><input type="datetime-local" value={form.starts_at} onChange={(event) => updateForm('starts_at', event.target.value)} className={fieldClass} /></div>
                                        <div><label className={labelClass}>Termina em (opcional)</label><input type="datetime-local" value={form.ends_at} onChange={(event) => updateForm('ends_at', event.target.value)} className={fieldClass} /></div>
                                    </div>
                                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5"><input type="checkbox" checked={form.is_active} onChange={(event) => updateForm('is_active', event.target.checked)} className="h-4 w-4 accent-blue-600" /><span className="text-sm font-bold text-slate-700">Banner ativo e visível no cardápio</span></label>
                                </div>

                                {Object.entries(errors).filter(([key, value]) => value && key !== 'image' && key !== 'title').map(([key, value]) => <p key={key} className="text-xs font-medium text-rose-600">{value}</p>)}
                                <div className="flex w-full flex-col-reverse gap-2 border-t border-slate-100 pt-4">
                                    <button type="button" onClick={() => router.visit('/cardapio-digital/banners')} className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50">Cancelar</button>
                                    <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">Salvar</button>
                                </div>
                            </form>
                        )}
                    </section>
                </div>

                <aside className="grid gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-relaxed text-blue-900 sm:grid-cols-3">
                    <p className="flex gap-2"><MonitorSmartphone className="mt-0.5 h-4 w-4 shrink-0" /><span><b>Vitrine responsiva.</b> Escolha quais dispositivos devem exibir cada campanha.</span></p>
                    <p className="flex gap-2"><ExternalLink className="mt-0.5 h-4 w-4 shrink-0" /><span><b>Destinos seguros.</b> O sistema valida links, produtos e categorias pertencentes à sua loja.</span></p>
                    <p className="flex gap-2"><Smartphone className="mt-0.5 h-4 w-4 shrink-0" /><span><b>Agendamento.</b> Defina início e término para promoções sazonais sem precisar removê-las.</span></p>
                </aside>
                <Link href="/cardapio-digital/banners" className="inline-flex w-fit items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-700"><ArrowLeft className="h-4 w-4" />Voltar aos banners</Link>
            </div>
        </AppLayout>
    );
}

function actionLabel(action: ActionType): string {
    return {
        none: 'Sem ação',
        product: 'Produto',
        category: 'Categoria',
        url: 'Link externo',
        whatsapp: 'WhatsApp',
        phone: 'Telefone',
    }[action];
}

function deviceLabel(device: DisplayDevice): string {
    return { all: 'Todos os dispositivos', mobile: 'Celular', desktop: 'Computador' }[device];
}
