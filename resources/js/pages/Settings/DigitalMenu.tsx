import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    Globe,
    Palette,
    ExternalLink,
    Copy,
    Check,
    Power,
    Sparkles,
    AlertCircle,
    Clock,
    CreditCard,
} from 'lucide-react';

interface StoreDigitalMenuData {
    id: number;
    display_name: string;
    digital_menu_enabled: boolean;
    digital_menu_slug: string | null;
    digital_menu_subdomain: string | null;
    digital_menu_custom_domain: string | null;
    digital_menu_theme: string | null;
    digital_menu_primary_color: string | null;
    digital_menu_secondary_color: string | null;
    digital_menu_background_color: string | null;
    digital_menu_description: string | null;
    digital_menu_cash_enabled: boolean;
    digital_menu_show_delivery_time: boolean;
    digital_menu_preparation_minutes: number;
    digital_menu_delivery_minutes_per_km: number;
}

const THEMES = [
    {
        id: 'modern',
        name: 'Moderno Clean',
        desc: 'Cards claros, cantos arredondados e barra fixa elegante.',
        previewBg: '#f8fafc',
        previewCard: '#ffffff',
        previewText: '#0f172a',
    },
    {
        id: 'dark',
        name: 'Dark Gourmet',
        desc: 'Fundo escuro sofisticado ideal para hamburguerias e pizzarias.',
        previewBg: '#09090b',
        previewCard: '#18181b',
        previewText: '#fafafa',
    },
    {
        id: 'classic',
        name: 'Clássico Tradicional',
        desc: 'Tons quentes acolhedores com visual de cardápio editorial.',
        previewBg: '#faf7f2',
        previewCard: '#ffffff',
        previewText: '#292524',
    },
    {
        id: 'minimal',
        name: 'Minimalista',
        desc: 'Visual ultra limpo com bordas finas e foco total nos pratos.',
        previewBg: '#ffffff',
        previewCard: '#f8fafc',
        previewText: '#111827',
    },
    {
        id: 'vibrant',
        name: 'Vibrante Express',
        desc: 'Banner marcante e botões em destaque para alta conversão.',
        previewBg: '#fff7ed',
        previewCard: '#ffffff',
        previewText: '#1e293b',
    },
] as const;

const COLOR_PRESETS = [
    { name: 'Azul Coelho', primary: '#2563eb', secondary: '#0f172a' },
    { name: 'Laranja Delivery', primary: '#ea580c', secondary: '#1c1917' },
    { name: 'Vermelho Burger', primary: '#dc2626', secondary: '#18181b' },
    { name: 'Verde Fresh', primary: '#059669', secondary: '#064e3b' },
    { name: 'Roxo Açaí', primary: '#7c3aed', secondary: '#2e1065' },
    { name: 'Dourado Gourmet', primary: '#d97706', secondary: '#111827' },
];

const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

export default function DigitalMenuSettings({
    store,
    baseDomain,
}: {
    store: StoreDigitalMenuData;
    baseDomain: string;
}) {
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const { data, setData, post, processing, errors } = useForm<{
        digital_menu_enabled: boolean;
        digital_menu_slug: string;
        digital_menu_subdomain: string;
        digital_menu_custom_domain: string;
        digital_menu_theme: string;
        digital_menu_primary_color: string;
        digital_menu_secondary_color: string;
        digital_menu_background_color: string;
        digital_menu_description: string;
        digital_menu_cash_enabled: boolean;
        digital_menu_show_delivery_time: boolean;
        digital_menu_preparation_minutes: number;
        digital_menu_delivery_minutes_per_km: number;
    }>({
        digital_menu_enabled: Boolean(store.digital_menu_enabled),
        digital_menu_slug: store.digital_menu_slug ?? '',
        digital_menu_subdomain: store.digital_menu_subdomain ?? '',
        digital_menu_custom_domain: store.digital_menu_custom_domain ?? '',
        digital_menu_theme: store.digital_menu_theme || 'modern',
        digital_menu_primary_color: store.digital_menu_primary_color || '#2563eb',
        digital_menu_secondary_color: store.digital_menu_secondary_color || '#0f172a',
        digital_menu_background_color: store.digital_menu_background_color || '',
        digital_menu_description: store.digital_menu_description ?? '',
        digital_menu_cash_enabled: Boolean(store.digital_menu_cash_enabled ?? true),
        digital_menu_show_delivery_time: Boolean(store.digital_menu_show_delivery_time ?? false),
        digital_menu_preparation_minutes: Number(store.digital_menu_preparation_minutes ?? 30),
        digital_menu_delivery_minutes_per_km: Number(store.digital_menu_delivery_minutes_per_km ?? 5),
    });

    const slugUrl = `https://${baseDomain}/loja/${data.digital_menu_slug || 'sua-loja'}`;
    const localPreviewPath = `/loja/${data.digital_menu_slug || store.digital_menu_slug || ''}`;
    const subdomainUrl = data.digital_menu_subdomain
        ? `https://${data.digital_menu_subdomain}.${baseDomain}`
        : null;
    const customDomainUrl = data.digital_menu_custom_domain
        ? `https://${data.digital_menu_custom_domain}`
        : null;

    const copyText = (key: string, value: string) => {
        navigator.clipboard?.writeText(value);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
    };

    const handleSlugChange = (val: string) => {
        const clean = val
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-+|-+$/g, '');
        setData('digital_menu_slug', clean);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/cardapio-digital/configuracoes', {
            preserveScroll: true,
        });
    };

    return (
        <AppLayout title="Cardápio Digital">
            <Head title="Cardápio Digital — Configurações" />

            <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 pb-12">
                {/* Header & Status Toggle */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex justify-end">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setData('digital_menu_enabled', !data.digital_menu_enabled)}
                            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                                data.digital_menu_enabled
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                        >
                            <Power className="w-4 h-4" />
                            {data.digital_menu_enabled ? 'Cardápio Ativo' : 'Cardápio Desativado'}
                        </button>

                        {data.digital_menu_slug && (
                            <a
                                href={localPreviewPath}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                            >
                                <ExternalLink className="w-4 h-4" />
                                Abrir Cardápio
                            </a>
                        )}
                    </div>
                </div>

                {/* Link & Endereço */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-slate-900">Endereço do Cardápio</h2>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                            Somente produtos de Delivery
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Nome do Link (Slug da Loja) *
                            </label>
                            <div className="flex items-stretch rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/10">
                                <span className="px-3.5 py-2.5 text-sm text-slate-500 bg-slate-100 border-r border-slate-200 select-none">
                                    https://{baseDomain}/loja/
                                </span>
                                <input
                                    type="text"
                                    value={data.digital_menu_slug}
                                    onChange={(e) => handleSlugChange(e.target.value)}
                                    placeholder="minha-loja"
                                    className="flex-1 px-3.5 py-2.5 bg-transparent text-sm text-slate-900 outline-none font-medium"
                                />
                                <button
                                    type="button"
                                    onClick={() => copyText('slugUrl', slugUrl)}
                                    className="px-3.5 bg-white border-l border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                    {copiedKey === 'slugUrl' ? (
                                        <>
                                            <Check className="w-3.5 h-3.5 text-emerald-600" /> Copiado
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3.5 h-3.5" /> Copiar
                                        </>
                                    )}
                                </button>
                            </div>
                            {errors.digital_menu_slug && (
                                <p className="text-xs text-rose-600 mt-1 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5" /> {errors.digital_menu_slug}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Subdomínio da Plataforma (Opcional)
                            </label>
                            <div className="flex items-stretch rounded-xl border border-slate-200 bg-slate-50/60 overflow-hidden focus-within:border-blue-600">
                                <input
                                    type="text"
                                    value={data.digital_menu_subdomain}
                                    onChange={(e) =>
                                        setData(
                                            'digital_menu_subdomain',
                                            e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                                        )
                                    }
                                    placeholder="pizzariadoze"
                                    className="flex-1 px-3.5 py-2.5 bg-transparent text-sm text-slate-900 outline-none"
                                />
                                <span className="px-3 py-2.5 text-xs text-slate-500 bg-slate-100 border-l border-slate-200">
                                    .{baseDomain}
                                </span>
                            </div>
                            {subdomainUrl && (
                                <p className="text-xs text-slate-500 mt-1">URL: {subdomainUrl}</p>
                            )}
                            {errors.digital_menu_subdomain && (
                                <p className="text-xs text-rose-600 mt-1">{errors.digital_menu_subdomain}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Domínio Próprio do Lojista (Opcional)
                            </label>
                            <input
                                type="text"
                                value={data.digital_menu_custom_domain}
                                onChange={(e) => setData('digital_menu_custom_domain', e.target.value.toLowerCase().trim())}
                                placeholder="cardapio.sualoja.com.br"
                                className={inputClass}
                            />
                            {customDomainUrl && (
                                <p className="text-xs text-slate-500 mt-1">URL: {customDomainUrl}</p>
                            )}
                            {errors.digital_menu_custom_domain && (
                                <p className="text-xs text-rose-600 mt-1">{errors.digital_menu_custom_domain}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Temas e Cores */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-6">
                    <div className="flex items-center gap-2">
                        <Palette className="w-5 h-5 text-blue-600" />
                        <h2 className="text-base font-bold text-slate-900">Tema e Cores do Cardápio</h2>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-3">Escolha o Tema</label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5 gap-4">
                            {THEMES.map((theme) => {
                                const selected = data.digital_menu_theme === theme.id;
                                return (
                                    <button
                                        key={theme.id}
                                        type="button"
                                        onClick={() => setData('digital_menu_theme', theme.id)}
                                        className={`group text-left rounded-2xl border p-3.5 transition-all cursor-pointer hover:-translate-y-0.5 hover:shadow-lg ${
                                            selected
                                                ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/30 shadow-md'
                                                : 'border-slate-200 hover:border-slate-300 bg-white'
                                        }`}
                                    >
                                        <div
                                            className="relative mb-3 h-32 overflow-hidden rounded-xl border border-black/5 p-2.5 shadow-inner"
                                            style={{ background: `linear-gradient(145deg, ${theme.previewBg}, ${theme.previewCard})` }}
                                        >
                                            <div className="absolute inset-x-0 top-0 h-10 opacity-90" style={{ background: `linear-gradient(120deg, ${data.digital_menu_secondary_color}, ${data.digital_menu_primary_color})` }} />
                                            <div className="relative flex items-center justify-between">
                                                <span className="h-5 w-5 rounded-lg border border-white/60 bg-white/80 shadow-sm" />
                                                <span className="h-2 w-14 rounded-full bg-white/90" />
                                                <span className="h-4 w-10 rounded-full bg-white/25" />
                                            </div>
                                            <div className="relative mt-3 flex gap-1">
                                                {['Todos', 'Destaques', 'Bebidas'].map((label, index) => <span key={label} className="rounded-full px-1.5 py-0.5 text-[5px] font-bold" style={{ backgroundColor: index === 0 ? data.digital_menu_primary_color : theme.previewCard, color: index === 0 ? '#fff' : theme.previewText }}>{label}</span>)}
                                            </div>
                                            <div className="relative mt-2 grid grid-cols-2 gap-1.5">
                                                {[0, 1].map((item) => (
                                                    <div key={item} className="flex gap-1 rounded-lg border border-black/5 p-1 shadow-sm" style={{ backgroundColor: theme.previewCard }}>
                                                        <span className="h-8 w-8 shrink-0 rounded-md" style={{ background: item === 0 ? `linear-gradient(135deg, ${data.digital_menu_primary_color}, #fbbf24)` : `linear-gradient(135deg, ${data.digital_menu_secondary_color}, #fb7185)` }} />
                                                        <span className="flex flex-1 flex-col justify-center gap-1"><i className="h-1 w-8 rounded-full" style={{ backgroundColor: theme.previewText, opacity: .8 }} /><i className="h-1 w-5 rounded-full" style={{ backgroundColor: data.digital_menu_primary_color }} /><i className="h-2 w-8 rounded-full" style={{ backgroundColor: `${data.digital_menu_primary_color}30` }} /></span>
                                                    </div>
                                                ))}
                                            </div>
                                            {selected && <span className="absolute bottom-1.5 right-1.5 rounded-full bg-emerald-500 px-2 py-1 text-[8px] font-extrabold text-white shadow">Selecionado</span>}
                                        </div>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="text-sm font-extrabold text-slate-900">{theme.name}</div>
                                            <Sparkles className={`h-4 w-4 ${selected ? 'text-blue-600' : 'text-slate-300 group-hover:text-blue-400'}`} />
                                        </div>
                                        <div className="mt-1 text-xs leading-relaxed text-slate-500">{theme.desc}</div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="text-xs font-semibold text-slate-700">Paletas Rápidas</label>
                            <div className="flex flex-wrap gap-2">
                                {COLOR_PRESETS.map((preset) => (
                                    <button
                                        key={preset.name}
                                        type="button"
                                        onClick={() => {
                                            setData('digital_menu_primary_color', preset.primary);
                                            setData('digital_menu_secondary_color', preset.secondary);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                    >
                                        <span
                                            className="w-3 h-3 rounded-full"
                                            style={{ backgroundColor: preset.primary }}
                                        />
                                        {preset.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Cor Principal (Botões e Destaques)
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={data.digital_menu_primary_color}
                                        onChange={(e) => setData('digital_menu_primary_color', e.target.value)}
                                        className="w-11 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5 bg-white"
                                    />
                                    <input
                                        type="text"
                                        value={data.digital_menu_primary_color}
                                        onChange={(e) => setData('digital_menu_primary_color', e.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Cor Secundária (Cabeçalho / Detalhes)
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={data.digital_menu_secondary_color}
                                        onChange={(e) => setData('digital_menu_secondary_color', e.target.value)}
                                        className="w-11 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5 bg-white"
                                    />
                                    <input
                                        type="text"
                                        value={data.digital_menu_secondary_color}
                                        onChange={(e) => setData('digital_menu_secondary_color', e.target.value)}
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Cor de Fundo (Opcional — sobrescreve o tema)
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="color"
                                        value={data.digital_menu_background_color || '#f8fafc'}
                                        onChange={(e) => setData('digital_menu_background_color', e.target.value)}
                                        className="w-11 h-10 rounded-lg border border-slate-200 cursor-pointer p-0.5 bg-white"
                                    />
                                    <input
                                        type="text"
                                        value={data.digital_menu_background_color}
                                        onChange={(e) => setData('digital_menu_background_color', e.target.value)}
                                        placeholder="Padrão do tema"
                                        className={inputClass}
                                    />
                                    {data.digital_menu_background_color && (
                                        <button
                                            type="button"
                                            onClick={() => setData('digital_menu_background_color', '')}
                                            className="text-xs text-slate-500 hover:text-rose-600 px-2 py-2 cursor-pointer"
                                            title="Usar fundo padrão do tema"
                                        >
                                            Limpar
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Descrição e Banner */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Mensagem de Boas-vindas / Descrição
                            </label>
                            <textarea
                                rows={3}
                                value={data.digital_menu_description}
                                onChange={(e) => setData('digital_menu_description', e.target.value)}
                                placeholder="Ex: Os melhores lanches artesanais da cidade, quentinhos até você!"
                                className={inputClass}
                            />
                        </div>

                        <div className="flex flex-col justify-center rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                            <span className="text-xs font-extrabold text-blue-900">Banners e promoções</span>
                            <p className="mt-1 text-xs leading-relaxed text-blue-800">Envie imagens ou crie artes, configure ações de clique, ordem e período de exibição.</p>
                            <Link href="/cardapio-digital/banners" className="mt-3 inline-flex w-fit items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700">
                                Gerenciar banners
                                <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>

                {/* Meios de pagamento e prazos de entrega */}
                <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <CreditCard className="w-5 h-5 text-blue-600" />
                            <h2 className="text-base font-bold text-slate-900">Pagamentos e Prazos</h2>
                        </div>
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                            Só Mercado Pago por enquanto
                        </span>
                    </div>

                    <div className="space-y-4">
                        <button
                            type="button"
                            onClick={() => setData('digital_menu_cash_enabled', !data.digital_menu_cash_enabled)}
                            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                                data.digital_menu_cash_enabled
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                        >
                            <CreditCard className="w-4 h-4" />
                            {data.digital_menu_cash_enabled ? 'Aceitar Dinheiro na Entrega' : 'Não Aceitar Dinheiro'}
                        </button>
                        <p className="text-xs text-slate-500">
                            Quando ativado, o cliente pode pagar em dinheiro na entrega. O pedido aparece para aprovação do lojista imediatamente.
                        </p>

                        <div className="border-t border-slate-100 pt-3">
                            <div className="flex items-center gap-2 mb-3">
                                <button
                                    type="button"
                                    onClick={() => setData('digital_menu_show_delivery_time', !data.digital_menu_show_delivery_time)}
                                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                                        data.digital_menu_show_delivery_time
                                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                            : 'bg-slate-100 border-slate-200 text-slate-600'
                                    }`}
                                >
                                    <Clock className="w-4 h-4" />
                                    {data.digital_menu_show_delivery_time ? 'Mostrar Tempo de Entrega' : 'Ocultar Tempo de Entrega'}
                                </button>
                            </div>
                            <p className="text-xs text-slate-500 mb-3">
                                Exibe ao cliente o tempo estimado de entrega (tempo de preparo + entrega por KM). Somente aparece se a lojista permitir.
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Tempo Médio de Preparo (min)
                                    </label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={600}
                                        value={data.digital_menu_preparation_minutes}
                                        onChange={(e) => setData('digital_menu_preparation_minutes', Number(e.target.value) || 30)}
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                        Minutos por KM de Entrega
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={120}
                                        value={data.digital_menu_delivery_minutes_per_km}
                                        onChange={(e) => setData('digital_menu_delivery_minutes_per_km', Number(e.target.value) || 5)}
                                        className={inputClass}
                                    />
                                </div>
                            </div>
                            <p className="text-xs text-slate-500">
                                Exemplo: preparo 30 min + 5 min/km → endereço a 2 km mostra 40 min de entrega estimada.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Save button */}
                <div className="w-full">
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex w-full items-center justify-center px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-sm disabled:opacity-60 cursor-pointer transition-colors"
                    >
                        Salvar
                    </button>
                </div>
            </form>
        </AppLayout>
    );
}
