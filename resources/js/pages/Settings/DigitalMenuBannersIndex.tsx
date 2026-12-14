import React, { useMemo } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    ExternalLink,
    ImagePlus,
    Pencil,
    Plus,
    Sparkles,
    Upload,
    WandSparkles,
    Trash2,
} from 'lucide-react';

type ActionType = 'none' | 'product' | 'url' | 'whatsapp' | 'phone' | 'category';
type DisplayDevice = 'all' | 'mobile' | 'desktop';

interface Banner {
    id: number;
    title: string;
    image_url: string;
    sort_order: number;
    is_active: boolean;
    action_type: ActionType;
    display_device: DisplayDevice;
}

export default function DigitalMenuBannersIndex({ banners }: { banners: Banner[] }) {
    const orderedBanners = useMemo(() => [...banners].sort((a, b) => a.sort_order - b.sort_order || a.id - b.id), [banners]);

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
            <Head title="Banners — Cardápio Digital" />
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pb-12">
                <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                    <div className="flex items-start gap-4">
                        <div className="rounded-2xl bg-blue-50 p-3 text-blue-700"><ImagePlus className="h-6 w-6" /></div>
                        <div>
                            <div className="mb-1 flex items-center gap-2 text-sm font-bold text-blue-700"><Link href="/cardapio-digital/configuracoes" className="hover:underline">Cardápio Digital</Link><span>/</span><span>Banners</span></div>
                            <h1 className="text-2xl font-black tracking-tight text-slate-900">Banners e campanhas</h1>
                            <p className="mt-1 max-w-2xl text-sm text-slate-500">Gerencie a vitrine, a ordem de exibição e o destino de cada campanha.</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link href="/cardapio-digital/banners/enviar" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50">
                            <Upload className="h-4 w-4" /> Enviar banner pronto
                        </Link>
                        <Link href="/cardapio-digital/banners/criar" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700">
                            <WandSparkles className="h-4 w-4" /> Criar arte
                        </Link>
                    </div>
                </header>

                <aside className="flex flex-wrap items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-950">
                    <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <div><p className="font-extrabold">Tamanho padrão recomendado: 1200 × 400 px</p><p className="mt-0.5 text-xs leading-relaxed text-blue-800">Proporção 3:1, ideal para a faixa de destaque do cardápio. No criador você pode escolher outras dimensões; ao enviar uma arte pronta, imagens com outra proporção podem ser recortadas na exibição.</p></div>
                </aside>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex items-center justify-between gap-3">
                        <div><h2 className="text-lg font-extrabold text-slate-900">Sua vitrine</h2><p className="text-xs text-slate-500">Use as setas para mudar a ordem dos banners no cardápio público.</p></div>
                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{orderedBanners.length} {orderedBanners.length === 1 ? 'banner' : 'banners'}</span>
                    </div>

                    {orderedBanners.length === 0 ? (
                        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
                            <div className="mb-3 rounded-2xl bg-white p-4 text-blue-600 shadow-sm"><ImagePlus className="h-7 w-7" /></div>
                            <h3 className="font-bold text-slate-800">Sua vitrine ainda está vazia</h3>
                            <p className="mt-1 max-w-sm text-sm text-slate-500">Envie uma imagem já pronta ou monte uma arte dentro do sistema.</p>
                            <div className="mt-4 flex flex-wrap justify-center gap-2"><Link href="/cardapio-digital/banners/enviar" className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700">Enviar imagem pronta</Link><Link href="/cardapio-digital/banners/criar" className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white">Criar uma arte</Link></div>
                        </div>
                    ) : (
                        <ol className="space-y-3">
                            {orderedBanners.map((banner, index) => (
                                <li key={banner.id} className="overflow-hidden rounded-2xl border border-slate-200">
                                    <div className="grid grid-cols-[120px_minmax(0,1fr)] sm:grid-cols-[200px_minmax(0,1fr)]">
                                        <div className="relative min-h-28 bg-slate-100"><img src={banner.image_url} alt={banner.title} className="absolute inset-0 h-full w-full object-cover" /><span className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-xs font-black text-white">{index + 1}</span></div>
                                        <div className="flex min-w-0 flex-col justify-between gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
                                            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-extrabold text-slate-900">{banner.title}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${banner.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{banner.is_active ? 'Ativo' : 'Pausado'}</span></div><p className="mt-1 text-xs text-slate-500">{actionLabel(banner.action_type)} · {deviceLabel(banner.display_device)}</p></div>
                                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                <button type="button" onClick={() => moveBanner(index, -1)} disabled={index === 0} title="Mover para cima" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                                                <button type="button" onClick={() => moveBanner(index, 1)} disabled={index === orderedBanners.length - 1} title="Mover para baixo" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                                                <Link href={`/cardapio-digital/banners/${banner.id}/editar`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Pencil className="h-3.5 w-3.5" />Editar</Link>
                                                <button type="button" onClick={() => removeBanner(banner)} title="Remover banner" className="rounded-lg border border-rose-100 p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                                            </div>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>

                <Link href="/cardapio-digital/configuracoes" className="inline-flex w-fit items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-700"><ArrowLeft className="h-4 w-4" />Voltar às configurações do cardápio</Link>
            </div>
        </AppLayout>
    );
}

function actionLabel(action: ActionType): string {
    return { none: 'Sem ação', product: 'Produto', category: 'Categoria', url: 'Link externo', whatsapp: 'WhatsApp', phone: 'Telefone' }[action];
}

function deviceLabel(device: DisplayDevice): string {
    return { all: 'Todos os dispositivos', mobile: 'Celular', desktop: 'Computador' }[device];
}
