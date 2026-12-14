import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { Activity, CalendarDays, Search, ShieldCheck } from 'lucide-react';
import AppLayout from '../../components/AppLayout';

interface Actor { name: string }
interface ActivityEntry {
    id: number;
    action: string;
    subject_type: string | null;
    subject_id: string | null;
    description: string;
    before: Record<string, unknown> | null;
    after: Record<string, unknown> | null;
    ip_address: string | null;
    created_at: string;
    actor?: Actor | null;
}
interface Paginator<T> { data: T[]; current_page: number; last_page: number; prev_page_url: string | null; next_page_url: string | null }
interface Props { logs: Paginator<ActivityEntry>; filters: { action?: string; q?: string; from?: string; to?: string } }

const inputClass = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const actionLabels: Record<string, string> = {
    'order.cancelled': 'Venda cancelada',
    'product.price_changed': 'Preço de produto alterado',
    'cash_register.closed': 'Caixa fechado',
    'purchase.received': 'Compra recebida',
};
const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
const serialize = (value: Record<string, unknown> | null) => value ? JSON.stringify(value, null, 2) : null;

export default function ActivityLogsIndex({ logs, filters }: Props) {
    return (
        <AppLayout title="Logs de Atividades">
            <Head title="Logs de Atividades - CoelhoPDV" />
            <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-6">
                <form method="get" action="/auditoria" className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
                    <label className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={filters.q} placeholder="Pessoa, ação ou registro" className={`${inputClass} w-full pl-9`} /></label>
                    <select name="action" defaultValue={filters.action ?? ''} className={inputClass}><option value="">Todas as ações</option>{Object.entries(actionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                    <label className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Data inicial" type="date" name="from" defaultValue={filters.from} className={`${inputClass} w-full pl-9`} /></label>
                    <label className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Data final" type="date" name="to" defaultValue={filters.to} className={`${inputClass} w-full pl-9`} /></label>
                    <div className="flex gap-2 lg:col-span-5"><button className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-700">Filtrar registros</button><Link href="/auditoria" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Limpar</Link></div>
                </form>
                <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-1">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800"><h2 className="font-bold text-slate-900 dark:text-white">Atividades registradas</h2><span className="text-xs text-slate-500">Página {logs.current_page} de {logs.last_page}</span></div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                        {logs.data.map((log) => <article key={log.id} className="grid gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_auto]">
                            <div className="flex gap-3"><div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Activity className="h-4 w-4" /></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-900 dark:text-white">{actionLabels[log.action] ?? log.action}</h3>{log.subject_id && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">#{log.subject_id}</span>}</div><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{log.description}</p><p className="mt-1 text-xs text-slate-500">Por {log.actor?.name ?? 'Usuário removido'} · {log.ip_address ?? 'IP indisponível'} · {log.subject_type?.split('\\').pop() ?? 'Registro'}</p>
                                {(log.before || log.after) && <details className="mt-3"><summary className="cursor-pointer text-xs font-bold text-violet-700 dark:text-violet-300">Ver alterações registradas</summary><div className="mt-2 grid gap-2 sm:grid-cols-2">{log.before && <div><p className="mb-1 text-[10px] font-bold uppercase text-slate-400">Antes</p><pre className="max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">{serialize(log.before)}</pre></div>}{log.after && <div><p className="mb-1 text-[10px] font-bold uppercase text-slate-400">Depois</p><pre className="max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">{serialize(log.after)}</pre></div>}</div></details>}
                            </div></div><time className="whitespace-nowrap text-xs text-slate-500">{dateTime(log.created_at)}</time>
                        </article>)}
                        {logs.data.length === 0 && <div className="px-5 py-14 text-center"><Activity className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm text-slate-500">Nenhuma atividade encontrada para os filtros informados.</p></div>}
                    </div>
                    <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">{logs.prev_page_url && <Link href={logs.prev_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Anterior</Link>}{logs.next_page_url && <Link href={logs.next_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Próxima</Link>}</div>
                </section>
            </div>
        </AppLayout>
    );
}
