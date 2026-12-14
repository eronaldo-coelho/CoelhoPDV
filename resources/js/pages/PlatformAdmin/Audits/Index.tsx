import React from 'react';
import { Head } from '@inertiajs/react';
import { History, ShieldCheck } from 'lucide-react';
import PlatformAdminLayout from '@/components/PlatformAdminLayout';

type Audit = { id: number; admin_login?: string | null; action: string; store_id?: number | null; user_id?: number | null; details?: Record<string, unknown> | null; ip_address?: string | null; created_at: string };
type Props = { audits: { data: Audit[]; links: Array<{ url: string | null; label: string; active: boolean }>; current_page: number; last_page: number; total: number } };
const actionLabels: Record<string, string> = {
    'login.succeeded': 'Entrada administrativa', 'login.failed': 'Tentativa de entrada recusada', 'logout': 'Sessão encerrada',
    'store.updated': 'Loja atualizada', 'plan.created': 'Plano criado', 'plan.updated': 'Plano atualizado', 'plan.deleted': 'Plano excluído',
    'user.blocked': 'Usuário bloqueado', 'user.unblocked': 'Usuário liberado', 'impersonation.started': 'Acesso assistido iniciado',
    'impersonation.ended': 'Acesso assistido encerrado', 'database.backup.created': 'Backup MySQL gerado',
    'impersonation.action': 'Operação realizada durante acesso assistido',
};
const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(value));

export default function AuditsIndex({ audits }: Props) {
    return (
        <PlatformAdminLayout title="Auditoria">
            <Head title="Auditoria · Administração" />
            <div className="mb-6"><p className="text-sm font-medium text-slate-500">Rastreabilidade administrativa</p><h2 className="mt-1 text-[26px] font-extrabold tracking-tight text-slate-950">Histórico de operações</h2><p className="mt-1 text-xs text-slate-500">Ações privilegiadas, alterações e acessos assistidos.</p></div>
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"><div className="divide-y divide-slate-100">{audits.data.map((audit) => <article key={audit.id} className="flex gap-3 p-4 sm:p-5"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><ShieldCheck aria-hidden="true" className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold text-slate-800">{actionLabels[audit.action] ?? audit.action}</p><time className="text-[10px] font-medium text-slate-500">{dateTime(audit.created_at)}</time></div><p className="mt-1 text-[10px] text-slate-500">Admin: {audit.admin_login || 'não autenticado'}{audit.store_id ? ` · Loja #${audit.store_id}` : ''}{audit.user_id ? ` · Usuário #${audit.user_id}` : ''}{audit.ip_address ? ` · IP ${audit.ip_address}` : ''}</p>{audit.details && <details className="mt-2"><summary className="cursor-pointer text-[10px] font-semibold text-violet-700">Ver detalhes registrados</summary><pre className="mt-2 max-h-56 overflow-auto rounded-xl bg-slate-50 p-3 text-[9px] leading-relaxed text-slate-600">{JSON.stringify(audit.details, null, 2)}</pre></details>}</div><History aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-slate-300" /></article>)}{audits.data.length === 0 && <div className="px-5 py-16 text-center"><History aria-hidden="true" className="mx-auto h-6 w-6 text-slate-300" /><p className="mt-2 text-xs text-slate-500">Nenhuma operação administrativa registrada.</p></div>}</div><div className="flex items-center justify-between border-t border-slate-100 px-5 py-3"><span className="text-[10px] text-slate-500">{audits.total} registro(s) · página {audits.current_page} de {audits.last_page}</span><div className="flex gap-1">{audits.links.map((link, index) => <a key={`${link.label}-${index}`} href={link.url ?? '#'} className={`grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[10px] font-bold ${link.active ? 'bg-violet-700 text-white' : link.url ? 'text-slate-600 hover:bg-slate-100' : 'pointer-events-none text-slate-300'}`}><span dangerouslySetInnerHTML={{ __html: link.label }} /></a>)}</div></div></div>
        </PlatformAdminLayout>
    );
}
