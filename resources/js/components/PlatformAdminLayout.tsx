import React, { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    CircleAlert,
    CircleCheck,
    Bell,
    ChevronRight,
    Database,
    LayoutDashboard,
    LogOut,
    ShieldCheck,
    Store,
    Users,
    X,
    BadgeDollarSign,
    History,
} from 'lucide-react';
import CoelhoPDVLogo from '@/components/CoelhoPDVLogo';

type AdminNotification = {
    newStores?: Array<{ id: number; trade_name?: string | null; legal_name: string; created_at: string }>;
    expiringCount?: number;
    total?: number;
};

type SharedProps = {
    platformAdmin?: { authenticated?: boolean; impersonating?: boolean; routePrefix?: string };
    notifications?: AdminNotification;
    flash?: { success?: string | null; error?: string | null };
    errors?: Record<string, string>;
};

const navigation = [
    { label: 'Visão geral', path: '', icon: LayoutDashboard },
    { label: 'Lojas', path: '/lojas', icon: Store },
    { label: 'Planos', path: '/planos', icon: BadgeDollarSign },
    { label: 'Usuários', path: '/usuarios', icon: Users },
    { label: 'Auditoria', path: '/historico', icon: History },
];

export default function PlatformAdminLayout({ children, title }: { children: React.ReactNode; title: string }) {
    const { url, props } = usePage<SharedProps>();
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const prefix = props.platformAdmin?.routePrefix || window.location.pathname.split('/').filter(Boolean)[0] || 'admin';
    const [notices, setNotices] = useState(props.notifications);
    const flash = props.flash;
    const pageError = Object.values(props.errors ?? {})[0];
    const pageMessage = flash?.success || flash?.error || pageError;

    useEffect(() => {
        const controller = new AbortController();
        let timer: number | undefined;
        const refresh = async () => {
            try {
                const response = await fetch(`/${prefix}/notificacoes`, { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: controller.signal });
                if (response.ok) setNotices(await response.json() as AdminNotification);
            } catch {
                // Keep the most recent notifications when the admin endpoint is temporarily unavailable.
            } finally {
                if (!controller.signal.aborted) timer = window.setTimeout(refresh, 60000);
            }
        };
        timer = window.setTimeout(refresh, 60000);
        return () => { controller.abort(); if (timer) window.clearTimeout(timer); };
    }, [prefix]);
    const activeCount = notices?.total ?? 0;
    const currentPath = url.split('?')[0];

    return (
        <div className="min-h-screen bg-[#f5f6fa] text-slate-900">
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-[258px] flex-col bg-[#101324] text-white lg:flex">
                <div className="flex h-[84px] items-center border-b border-white/10 px-6">
                    <CoelhoPDVLogo showText textClassName="font-bold text-[17px] tracking-tight text-white" subtitle="ADMINISTRADOR" />
                </div>
                <div className="px-5 pt-7 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">Operação</div>
                <nav className="flex-1 space-y-1 px-3">
                    {navigation.map(({ label, path, icon: Icon }) => {
                        const href = `/${prefix}${path}`;
                        const isActive = path === '' ? currentPath === href : currentPath.startsWith(href);
                        return (
                            <Link
                                key={label}
                                href={href}
                                className={`group flex items-center gap-3 rounded-xl px-3.5 py-3 text-[13px] font-semibold transition ${isActive ? 'bg-violet-600 text-white shadow-lg shadow-violet-950/30' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                            >
                                <Icon aria-hidden="true" className={`h-[18px] w-[18px] ${isActive ? 'text-white' : 'text-slate-500 group-hover:text-violet-300'}`} strokeWidth={1.8} />
                                <span>{label}</span>
                                {isActive && <ChevronRight aria-hidden="true" className="ml-auto h-4 w-4 opacity-70" />}
                            </Link>
                        );
                    })}
                </nav>
                <button onClick={() => router.post(`/${prefix}/sair`)} className="mx-3 mb-5 flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300">
                    <LogOut aria-hidden="true" className="h-[18px] w-[18px]" /> Encerrar sessão
                </button>
            </aside>

            <div className="lg:pl-[258px]">
                <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
                    <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-600">CoelhoPDV · Administração</div>
                        <h1 className="mt-0.5 truncate text-lg font-bold tracking-tight text-slate-900">{title}</h1>
                    </div>
                    <div className="relative flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setNotificationsOpen((open) => !open)}
                            aria-label="Abrir notificações"
                            className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-violet-200 hover:text-violet-700"
                        >
                            <Bell aria-hidden="true" className="h-[18px] w-[18px]" />
                            {activeCount > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{activeCount > 9 ? '9+' : activeCount}</span>}
                        </button>
                        {notificationsOpen && (
                            <div className="absolute right-0 top-12 z-40 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/10">
                                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
                                    <div><p className="text-sm font-bold text-slate-900">Novidades</p><p className="mt-0.5 text-[11px] text-slate-500">Cadastros e vencimentos</p></div>
                                    <button onClick={() => setNotificationsOpen(false)} aria-label="Fechar notificações" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"><X aria-hidden="true" className="h-4 w-4" /></button>
                                </div>
                                <div className="max-h-80 overflow-y-auto p-2">
                                    {(notices?.newStores ?? []).map((store) => (
                                        <Link key={store.id} href={`/${prefix}/lojas/${store.id}`} onClick={() => setNotificationsOpen(false)} className="flex gap-3 rounded-xl p-3 hover:bg-violet-50">
                                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700"><Store aria-hidden="true" className="h-4 w-4" /></span>
                                            <span className="min-w-0"><span className="block truncate text-xs font-bold text-slate-800">Nova loja: {store.trade_name || store.legal_name}</span><span className="mt-1 block text-[10px] text-slate-500">Cadastro nas últimas 24 horas</span></span>
                                        </Link>
                                    ))}
                                    {(notices?.expiringCount ?? 0) > 0 && <Link href={`/${prefix}/lojas`} onClick={() => setNotificationsOpen(false)} className="flex gap-3 rounded-xl p-3 hover:bg-amber-50"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700"><Bell aria-hidden="true" className="h-4 w-4" /></span><span><span className="block text-xs font-bold text-slate-800">Planos próximos do vencimento</span><span className="mt-1 block text-[10px] text-slate-500">{notices?.expiringCount} loja(s) nos próximos 14 dias</span></span></Link>}
                                    {activeCount === 0 && <div className="px-4 py-10 text-center"><Bell aria-hidden="true" className="mx-auto h-6 w-6 text-slate-300" /><p class="mt-2 text-xs font-medium text-slate-500">0 novidades</p></div>}
                                </div>
                            </div>
                        )}
                    </div>
                </header>
                <nav aria-label="Navegação administrativa" className="flex gap-1 overflow-x-auto border-b border-slate-200/80 bg-white px-3 py-2 lg:hidden">
                    {navigation.map(({ label, path, icon: Icon }) => {
                        const href = `/${prefix}${path}`;
                        const isActive = path === '' ? currentPath === href : currentPath.startsWith(href);
                        return <Link key={label} href={href} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[10px] font-bold ${isActive ? 'bg-violet-100 text-violet-800' : 'text-slate-500 hover:bg-slate-50'}`}><Icon aria-hidden="true" className="h-3.5 w-3.5" />{label}</Link>;
                    })}
                </nav>
                {props.platformAdmin?.impersonating && (
                    <div className="sticky top-[76px] z-10 flex items-center justify-between gap-3 bg-amber-400 px-5 py-2.5 text-xs font-bold text-amber-950 sm:px-8">
                        <span className="flex items-center gap-2"><ShieldCheck aria-hidden="true" className="h-4 w-4" /> Acesso assistido ativo · suas ações ficam registradas</span>
                        <button onClick={() => router.post(`/${prefix}/encerrar-acesso-assistido`)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-950 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-black"><X aria-hidden="true" className="h-3.5 w-3.5" /> Encerrar acesso</button>
                    </div>
                )}
                {pageMessage && <div className={`mx-auto mt-5 flex max-w-[1500px] items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${flash?.success ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}><span>{flash?.success ? <CircleCheck aria-hidden="true" className="h-4 w-4" /> : <CircleAlert aria-hidden="true" className="h-4 w-4" />}</span>{pageMessage}</div>}
                <main className="mx-auto w-full max-w-[1500px] px-4 py-7 sm:px-8 sm:py-9">{children}</main>
                <footer className="flex items-center justify-between border-t border-slate-200/70 px-5 py-5 text-[10px] font-medium text-slate-400 sm:px-8">
                    <span>CoelhoPDV · Painel administrativo</span><span className="inline-flex items-center gap-1.5"><Activity aria-hidden="true" className="h-3.5 w-3.5" /> Ambiente monitorado</span>
                </footer>
            </div>
        </div>
    );
}
