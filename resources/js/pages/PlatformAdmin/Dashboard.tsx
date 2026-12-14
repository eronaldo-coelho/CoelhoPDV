import React, { useEffect, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    Activity,
    ArrowDownRight,
    ArrowRight,
    ArrowUpRight,
    Bell,
    CalendarClock,
    CircleDollarSign,
    Database,
    HardDrive,
    MemoryStick,
    RefreshCw,
    Server,
    ShieldAlert,
    Store,
    Users,
    Wifi,
    WifiOff,
} from 'lucide-react';
import PlatformAdminLayout from '@/components/PlatformAdminLayout';

type StoreRow = { id: number; trade_name?: string | null; legal_name: string; is_active: boolean; created_at: string; logo_url?: string | null; plan?: { name: string; price: string } | null; users_count?: number; plan_expires_at?: string | null; plan_price_override?: string | null };
type Props = {
    stats: { stores: number; activeStores: number; suspendedStores: number; users: number; plans: number; expiring: number; lastAccessAt: string | null };
    recentStores: StoreRow[];
    expiringStores: StoreRow[];
};
type Metrics = {
    memory: { totalBytes: number; usedBytes: number; availableBytes: number; usedPercent: number; swapTotalBytes: number; swapUsedBytes: number };
    disk: { totalBytes: number; usedBytes: number; freeBytes: number; usedPercent: number };
    database: { sizeBytes: number };
    load: { oneMinute: number; fiveMinutes: number; fifteenMinutes: number; cpuCount: number; usedPercent: number };
    processes: { phpBytes: number; nodeBytes: number; mysqlBytes: number; phpProcesses: number; nodeProcesses: number; mysqlProcesses: number };
    whatsapp: { online: boolean; activeSessions: number; memoryUsageMb: number };
    sampledAt: string;
};

const bytes = (value: number) => value >= 1024 ** 3 ? `${(value / 1024 ** 3).toFixed(1)} GB` : `${(value / 1024 ** 2).toFixed(0)} MB`;
const dateTime = (value?: string | null) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Sem acesso registrado';
const money = (value?: string | number | null) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value ?? 0));

function RingCard({ title, value, used, total, percent, color, detail }: { title: string; value: string; used: string; total: string; percent: number; color: string; detail: string }) {
    const safePercent = Math.max(0, Math.min(100, percent));

    return (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.025]">
            <p className="text-xs font-bold text-slate-700">{title}</p>
            <div className="mt-4 flex items-center gap-4">
                <div className="relative grid h-[118px] w-[118px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${color} ${safePercent * 3.6}deg, #e9edf5 0deg)` }}>
                    <div className="grid h-[86px] w-[86px] place-items-center rounded-full bg-white text-center shadow-inner shadow-slate-200/50">
                        <div><p className="text-xl font-extrabold tracking-tight text-slate-950">{value}</p><p className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">ocupação</p></div>
                    </div>
                </div>
                <div className="min-w-0">
                    <p className="text-[10px] font-medium text-slate-400">Utilizado</p>
                    <p className="mt-0.5 text-sm font-extrabold text-slate-800">{used}</p>
                    <p className="mt-3 text-[10px] font-medium text-slate-400">Capacidade</p>
                    <p className="mt-0.5 text-xs font-bold text-slate-700">{total}</p>
                </div>
            </div>
            <p className="mt-4 truncate border-t border-slate-100 pt-3 text-[10px] font-medium text-slate-500">{detail}</p>
        </div>
    );
}

export default function PlatformAdminDashboard({ stats, recentStores, expiringStores }: Props) {
    const [metrics, setMetrics] = useState<Metrics | null>(null);
    const [metricsError, setMetricsError] = useState(false);
    const [csrfToken, setCsrfToken] = useState('');
    const prefix = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean)[0] || 'admin' : 'admin';

    useEffect(() => {
        setCsrfToken(document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '');
        const controller = new AbortController();
        let timer: number | undefined;
        const refresh = async () => {
            try {
                const response = await fetch(`/${prefix}/recursos`, { headers: { Accept: 'application/json' }, credentials: 'same-origin', signal: controller.signal });
                if (!response.ok) throw new Error('Métricas indisponíveis');
                setMetrics(await response.json() as Metrics);
                setMetricsError(false);
            } catch (error) {
                if (!controller.signal.aborted) setMetricsError(true);
            } finally {
                if (!controller.signal.aborted) timer = window.setTimeout(refresh, 15000);
            }
        };
        void refresh();
        return () => { controller.abort(); if (timer) window.clearTimeout(timer); };
    }, [prefix]);

    const tiles = [
        { title: 'Lojas cadastradas', value: stats.stores, detail: `${stats.activeStores} ativas`, icon: Store, color: 'bg-violet-50 text-violet-700', href: `/${prefix}/lojas` },
        { title: 'Usuários de loja', value: stats.users, detail: 'Contas vinculadas', icon: Users, color: 'bg-sky-50 text-sky-700', href: `/${prefix}/usuarios` },
        { title: 'Planos disponíveis', value: stats.plans, detail: 'Catálogo da plataforma', icon: CircleDollarSign, color: 'bg-emerald-50 text-emerald-700', href: `/${prefix}/planos` },
        { title: 'Vencem em 14 dias', value: stats.expiring, detail: `${stats.suspendedStores} lojas suspensas`, icon: CalendarClock, color: 'bg-amber-50 text-amber-700', href: `/${prefix}/lojas` },
    ];

    return (
        <PlatformAdminLayout title="Visão geral">
            <Head title="Administração da plataforma" />
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
                <div><p className="text-sm font-medium text-slate-500">Resumo operacional</p><h2 className="mt-1 text-[26px] font-extrabold tracking-tight text-slate-950">Visão geral da plataforma</h2><p className="mt-1 text-xs text-slate-500">Acompanhe lojas, acessos e infraestrutura da VPS.</p><p className="mt-1.5 text-[10px] text-slate-400">Último acesso registrado: {dateTime(stats.lastAccessAt)}</p></div>
                <form method="post" action={`/${prefix}/backup-mysql`} className="flex">
                    <input type="hidden" name="_token" value={csrfToken} />
                    <button disabled={!csrfToken} className="inline-flex h-10 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-violet-800 disabled:opacity-50"><Database aria-hidden="true" className="h-4 w-4" /> Backup MySQL</button>
                </form>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {tiles.map(({ title, value, detail, icon: Icon, color, href }) => <Link key={title} href={href} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-900/[0.025] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md"><div className="flex items-center justify-between"><div className={`grid h-10 w-10 place-items-center rounded-xl ${color}`}><Icon aria-hidden="true" className="h-[18px] w-[18px]" /></div><ArrowUpRight aria-hidden="true" className="h-4 w-4 text-slate-300 transition group-hover:text-violet-600" /></div><p className="mt-4 text-[26px] font-extrabold tracking-tight text-slate-950">{value}</p><p className="mt-0.5 text-xs font-bold text-slate-700">{title}</p><p className="mt-1 text-[10px] text-slate-500">{detail}</p></Link>)}
            </div>

            <section className="mt-8">
                <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-extrabold text-slate-900">Infraestrutura da VPS</h3>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                        <RefreshCw aria-hidden="true" className={`h-3 w-3 ${metrics ? 'text-emerald-500' : 'animate-spin'}`} />
                        {metrics ? `Atualizado às ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(metrics.sampledAt))}` : 'Coletando'}
                    </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    <RingCard
                        title="RAM"
                        value={metrics ? `${metrics.memory.usedPercent}%` : '—'}
                        used={metrics ? bytes(metrics.memory.usedBytes) : '—'}
                        total={metrics ? bytes(metrics.memory.totalBytes) : '—'}
                        percent={metrics?.memory.usedPercent ?? 0}
                        color="#7559f2"
                        detail={metrics ? `Disponível ${bytes(metrics.memory.availableBytes)} · PHP ${bytes(metrics.processes.phpBytes)} · Node ${bytes(metrics.processes.nodeBytes)}` : 'Aguardando VPS'}
                    />
                    <RingCard
                        title="Disco"
                        value={metrics ? `${metrics.disk.usedPercent}%` : '—'}
                        used={metrics ? bytes(metrics.disk.usedBytes) : '—'}
                        total={metrics ? bytes(metrics.disk.totalBytes) : '—'}
                        percent={metrics?.disk.usedPercent ?? 0}
                        color="#0ea5e9"
                        detail={metrics ? `Livre ${bytes(metrics.disk.freeBytes)}` : 'Aguardando VPS'}
                    />
                    <RingCard
                        title="vCPU"
                        value={metrics ? `${metrics.load.usedPercent}%` : '—'}
                        used={metrics ? `${metrics.load.oneMinute.toFixed(2)} carga` : '—'}
                        total={metrics ? `${metrics.load.cpuCount} vCPU` : '—'}
                        percent={metrics?.load.usedPercent ?? 0}
                        color="#6366f1"
                        detail={metrics ? `5 min ${metrics.load.fiveMinutes.toFixed(2)} · 15 min ${metrics.load.fifteenMinutes.toFixed(2)}` : 'Aguardando VPS'}
                    />
                    <RingCard
                        title="MySQL"
                        value={metrics ? bytes(metrics.database.sizeBytes) : '—'}
                        used={metrics ? bytes(metrics.database.sizeBytes) : '—'}
                        total={metrics ? bytes(metrics.disk.usedBytes) : '—'}
                        percent={metrics && metrics.disk.usedBytes > 0 ? Math.min(100, (metrics.database.sizeBytes / metrics.disk.usedBytes) * 100) : 0}
                        color="#10b981"
                        detail={metrics ? `${metrics.processes.mysqlProcesses} processo(s) · ${bytes(metrics.processes.mysqlBytes)} RAM` : 'Aguardando banco'}
                    />
                    <RingCard
                        title="WhatsApp"
                        value={metrics ? (metrics.whatsapp.online ? 'Online' : 'Offline') : '—'}
                        used={metrics ? `${metrics.whatsapp.memoryUsageMb} MB` : '—'}
                        total={metrics ? `${metrics.whatsapp.activeSessions} sessões` : '—'}
                        percent={metrics?.whatsapp.online ? Math.min(100, (metrics.whatsapp.memoryUsageMb / 512) * 100) : 0}
                        color="#22c55e"
                        detail={metrics?.whatsapp.online ? `${metrics.processes.nodeProcesses} processo(s) Node` : 'Serviço sem resposta'}
                    />
                </div>
                {metricsError && <p className="mt-3 text-[10px] font-medium text-amber-700">Falha na coleta de recursos da VPS.</p>}
            </section>

            <div className="mt-8 grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
                <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-extrabold text-slate-900">Lojas recentes</h3><p className="mt-0.5 text-[10px] text-slate-500">Últimos cadastros na plataforma</p></div><Link href={`/${prefix}/lojas`} className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-700 hover:text-violet-900">Todas as lojas <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /></Link></div>
                    <div className="divide-y divide-slate-100">
                        {recentStores.map((store) => <Link key={store.id} href={`/${prefix}/lojas/${store.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-slate-50"><div className="flex min-w-0 items-center gap-3">{store.logo_url ? <img src={store.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-xl border border-slate-100 object-cover" /> : <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><Store aria-hidden="true" className="h-4 w-4" /></div>}<div className="min-w-0"><p className="truncate text-xs font-bold text-slate-800">{store.trade_name || store.legal_name}</p><p className="mt-1 truncate text-[10px] text-slate-500">{store.plan?.name || 'Sem plano'} · {store.users_count ?? 0} usuário(s)</p></div></div><span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-bold ${store.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{store.is_active ? 'Ativa' : 'Suspensa'}</span></Link>)}
                        {recentStores.length === 0 && <p className="px-5 py-10 text-center text-xs text-slate-500">Ainda não há lojas cadastradas.</p>}
                    </div>
                </section>
                <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-extrabold text-slate-900">Próximos vencimentos</h3><p className="mt-0.5 text-[10px] text-slate-500">Planos que vencem nos próximos 14 dias</p></div><CalendarClock aria-hidden="true" className="h-4 w-4 text-amber-600" /></div>
                    <div className="divide-y divide-slate-100">
                        {expiringStores.map((store) => <Link key={store.id} href={`/${prefix}/lojas/${store.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-amber-50/60"><div className="min-w-0"><p className="truncate text-xs font-bold text-slate-800">{store.trade_name || store.legal_name}</p><p className="mt-1 text-[10px] text-slate-500">{store.plan?.name ?? 'Sem plano'} · {money(store.plan_price_override ?? store.plan?.price)}</p></div><span className="shrink-0 text-right"><span className="block text-[10px] font-bold text-amber-700">{dateTime(store.plan_expires_at)}</span><ArrowDownRight aria-hidden="true" className="ml-auto mt-1 h-3.5 w-3.5 text-amber-500" /></span></Link>)}
                        {expiringStores.length === 0 && <div className="px-5 py-10 text-center"><Bell aria-hidden="true" className="mx-auto h-5 w-5 text-slate-300" /><p className="mt-2 text-xs font-medium text-slate-500">Nenhum vencimento nos próximos 14 dias.</p></div>}
                    </div>
                </section>
            </div>
        </PlatformAdminLayout>
    );
}
