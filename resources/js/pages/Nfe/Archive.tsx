import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { CalendarDays, Download, FileText, Search } from 'lucide-react';
import AppLayout from '../../components/AppLayout';

interface FiscalDocument {
    id: number;
    model: string;
    number: string | null;
    series: number | null;
    access_key: string | null;
    protocol: string | null;
    status: string;
    has_xml: boolean;
    pdf_path: string | null;
    total: number;
    created_at: string;
    order?: { code: string } | null;
}

interface Paginator<T> {
    data: T[];
    current_page: number;
    last_page: number;
    prev_page_url: string | null;
    next_page_url: string | null;
}

interface Props {
    documents: Paginator<FiscalDocument>;
    filters: { q?: string; status?: string; from?: string; to?: string };
}

const inputClass = 'rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-violet-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
const statusLabel: Record<string, string> = { autorizado: 'Autorizada', autorizada: 'Autorizada', erro: 'Erro', rejeitada: 'Rejeitada', cancelada: 'Cancelada', processando: 'Processando' };

export default function NfeArchive({ documents, filters }: Props) {
    return (
        <AppLayout title="Notas Emitidas">
            <Head title="Notas Emitidas - CoelhoPDV" />
            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6">
                <form method="get" action="/nfe" className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
                    <label className="relative sm:col-span-2"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input name="q" defaultValue={filters.q} placeholder="Número, chave ou pedido" className={`${inputClass} w-full pl-9`} /></label>
                    <select name="status" defaultValue={filters.status ?? ''} className={inputClass}><option value="">Todos os status</option>{Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                    <label className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Data inicial" type="date" name="from" defaultValue={filters.from} className={`${inputClass} w-full pl-9`} /></label>
                    <label className="relative"><CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Data final" type="date" name="to" defaultValue={filters.to} className={`${inputClass} w-full pl-9`} /></label>
                    <div className="flex gap-2 lg:col-span-5"><button className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-700">Filtrar notas</button><Link href="/nfe" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Limpar</Link></div>
                </form>

                <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-1">
                    <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800"><h2 className="font-bold text-slate-900 dark:text-white">Documentos fiscais</h2><span className="text-xs text-slate-500">Página {documents.current_page} de {documents.last_page}</span></div>
                    <div className="overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-950/60"><tr><th className="px-5 py-3">Documento</th><th className="px-5 py-3">Pedido</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Total</th><th className="px-5 py-3">Emissão</th><th className="px-5 py-3 text-right">Arquivos</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {documents.data.map((document) => <tr key={document.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"><td className="px-5 py-4"><p className="font-bold text-slate-900 dark:text-white">NFC-e {document.number || '—'}</p><p className="mt-1 max-w-xs truncate text-xs text-slate-500">Série {document.series ?? '—'}{document.access_key ? ` · ${document.access_key}` : ''}</p></td><td className="px-5 py-4 font-medium text-slate-700 dark:text-slate-300">{document.order?.code ?? '—'}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${['autorizada', 'autorizado'].includes(document.status) ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : document.status === 'erro' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'}`}>{statusLabel[document.status] ?? document.status}</span></td><td className="px-5 py-4 font-bold tabular-nums text-slate-900 dark:text-white">{money(document.total)}</td><td className="px-5 py-4 text-xs text-slate-600 dark:text-slate-400">{dateTime(document.created_at)}</td><td className="px-5 py-4"><div className="flex justify-end gap-2">{document.pdf_path ? <a href={`/nfe/${document.id}/pdf`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-bold text-slate-700 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"><FileText className="h-3.5 w-3.5" />DANFE</a> : <span className="rounded-lg border border-slate-100 px-2.5 py-2 text-xs text-slate-400 dark:border-slate-800">Sem PDF</span>}{document.has_xml && <a href={`/nfe/${document.id}/xml`} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-bold text-slate-700 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:text-slate-300"><Download className="h-3.5 w-3.5" />XML</a>}</div></td></tr>)}
                        {documents.data.length === 0 && <tr><td colSpan={6} className="px-5 py-14 text-center text-sm text-slate-500">Nenhuma NFC-e encontrada para os filtros informados.</td></tr>}
                    </tbody></table></div>
                    <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800">{documents.prev_page_url && <Link href={documents.prev_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Anterior</Link>}{documents.next_page_url && <Link href={documents.next_page_url} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold dark:border-slate-700">Próxima</Link>}</div>
                </section>
            </div>
        </AppLayout>
    );
}
