import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowDownUp, ChevronLeft, ChevronRight, CircleCheck, CircleX, Search, Store, Users } from 'lucide-react';
import PlatformAdminLayout from '@/components/PlatformAdminLayout';

type StoreRow = {
    id: number; trade_name?: string | null; legal_name: string; document_number: string; email?: string | null; logo_url?: string | null; is_active: boolean;
    created_at: string; last_access_at?: string | null; users_count: number; plan_price_override?: string | null;
    plan_expires_at?: string | null; plan?: { id: number; name: string; price: string } | null;
};
type PageLink = { url: string | null; label: string; active: boolean };
type Props = { stores: { data: StoreRow[]; links: PageLink[]; current_page: number; last_page: number; total: number }; filters: { search: string } };
const formatDate = (date?: string | null) => date ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(date)) : 'Nunca acessou';
const formatMoney = (value?: string | null) => value ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value)) : '—';

export default function StoresIndex({ stores, filters }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const prefix = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean)[0] || 'admin' : 'admin';
    function submit(event: React.FormEvent) {
        event.preventDefault();
        router.get(`/${prefix}/lojas`, { search }, { preserveState: true, replace: true });
    }

    return (
        <PlatformAdminLayout title="Lojas">
            <Head title="Lojas · Administração" />
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-slate-500">Contas e assinaturas</p><h2 className="mt-1 text-[26px] font-extrabold tracking-tight text-slate-950">Lojas cadastradas</h2><p className="mt-1 text-xs text-slate-500">Consulte acesso, plano, vencimento e usuários de cada loja.</p></div><div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p><p className="mt-0.5 text-lg font-extrabold text-slate-900">{stores.total}</p></div></div>
            <form onSubmit={submit} className="mb-4 flex max-w-xl gap-2"><div className="relative flex-1"><Search aria-hidden="true" className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome, documento ou e-mail" className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" /></div><button className="h-11 rounded-xl bg-violet-700 px-4 text-xs font-bold text-white hover:bg-violet-800">Buscar</button></form>
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/[0.025]">
                <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left"><thead className="bg-slate-50/80 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500"><tr><th className="px-5 py-3.5">Loja</th><th className="px-4 py-3.5">Plano / valor</th><th className="px-4 py-3.5">Usuários</th><th className="px-4 py-3.5"><span className="inline-flex items-center gap-1"><ArrowDownUp aria-hidden="true" className="h-3 w-3" /> Último acesso</span></th><th className="px-4 py-3.5">Situação</th><th className="px-5 py-3.5 text-right">Detalhes</th></tr></thead><tbody className="divide-y divide-slate-100">
                    {stores.data.map((store) => <tr key={store.id} className="transition hover:bg-slate-50/70"><td className="px-5 py-4"><div className="flex items-center gap-3">{store.logo_url ? <img src={store.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-xl border border-slate-100 object-cover" /> : <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><Store aria-hidden="true" className="h-4 w-4" /></div>}<div className="min-w-0"><p className="max-w-[240px] truncate text-xs font-bold text-slate-800">{store.trade_name || store.legal_name}</p><p className="mt-1 text-[10px] text-slate-500">{store.document_number}</p></div></div></td><td className="px-4 py-4"><p className="text-xs font-bold text-slate-800">{store.plan?.name ?? 'Sem plano'}</p><p className="mt-1 text-[10px] text-slate-500">{formatMoney(store.plan_price_override ?? store.plan?.price ?? null)}{store.plan_expires_at ? ` · vence ${new Intl.DateTimeFormat('pt-BR').format(new Date(store.plan_expires_at))}` : ''}</p></td><td className="px-4 py-4"><span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"><Users aria-hidden="true" className="h-3.5 w-3.5 text-slate-400" />{store.users_count}</span></td><td className="px-4 py-4 text-xs font-medium text-slate-600">{formatDate(store.last_access_at)}</td><td className="px-4 py-4"><span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-bold ${store.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{store.is_active ? <CircleCheck aria-hidden="true" className="h-3 w-3" /> : <CircleX aria-hidden="true" className="h-3 w-3" />}{store.is_active ? 'Ativa' : 'Suspensa'}</span></td><td className="px-5 py-4 text-right"><Link href={`/${prefix}/lojas/${store.id}`} className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-[10px] font-bold text-slate-700 transition hover:border-violet-300 hover:text-violet-700">Gerenciar</Link></td></tr>)}
                    {stores.data.length === 0 && <tr><td colSpan={6} className="px-5 py-14 text-center"><Store aria-hidden="true" className="mx-auto h-6 w-6 text-slate-300" /><p className="mt-2 text-xs font-semibold text-slate-500">Nenhuma loja encontrada.</p></td></tr>}
                </tbody></table></div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3"><p className="text-[10px] text-slate-500">Página {stores.current_page} de {stores.last_page} · {stores.total} loja(s)</p><div className="flex items-center gap-1">{stores.links.map((link, index) => <Link key={`${link.label}-${index}`} href={link.url ?? '#'} preserveScroll aria-disabled={!link.url} className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[10px] font-bold ${link.active ? 'bg-violet-700 text-white' : link.url ? 'text-slate-600 hover:bg-slate-100' : 'pointer-events-none text-slate-300'}`}>{link.label.includes('Previous') ? <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5" /> : link.label.includes('Next') ? <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" /> : <span dangerouslySetInnerHTML={{ __html: link.label }} />}</Link>)}</div></div>
            </div>
        </PlatformAdminLayout>
    );
}
