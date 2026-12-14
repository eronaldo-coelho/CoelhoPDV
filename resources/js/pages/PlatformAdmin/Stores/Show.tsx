import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarClock,
    Check,
    CircleCheck,
    CircleX,
    KeyRound,
    LockKeyhole,
    Play,
    ShieldCheck,
    Store,
    Users,
} from 'lucide-react';
import PlatformAdminLayout from '@/components/PlatformAdminLayout';

type Permission = { key: string; label: string };
type StoreUser = { id: number; name: string; login: string; email?: string | null; role?: string; is_active: boolean; last_access_at?: string | null; role_relation?: { name: string } | null };
type StoreRecord = {
    id: number; trade_name?: string | null; legal_name: string; document_number: string; email?: string | null; phone?: string | null; logo_url?: string | null; is_active: boolean;
    created_at: string; plan_id?: number | null; plan_price_override?: string | null; plan_expires_at?: string | null;
    plan_features_override?: string[] | null; plan?: { id: number; name: string; price: string; features: string[] } | null;
};
type Props = { store: StoreRecord; users: StoreUser[]; plans: Array<{ id: number; name: string; price: string; is_active: boolean; features: string[] }>; permissionGroups: Record<string, Permission[]> };
type EditData = { plan_id: number | ''; plan_price_override: string; plan_expires_at: string; plan_features_override: string[] | null; is_active: boolean };
const dateTime = (value?: string | null) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Nunca acessou';

export default function StoreShow({ store, users, plans, permissionGroups }: Props) {
    const prefix = typeof window !== 'undefined' ? window.location.pathname.split('/').filter(Boolean)[0] || 'admin' : 'admin';
    const [inheritsPlan, setInheritsPlan] = useState(store.plan_features_override === null);
    const form = useForm<EditData>({
        plan_id: store.plan_id ?? '',
        plan_price_override: store.plan_price_override ?? '',
        plan_expires_at: store.plan_expires_at ? store.plan_expires_at.slice(0, 10) : '',
        plan_features_override: store.plan_features_override ?? [...(plans.find((plan) => plan.id === store.plan_id)?.features ?? store.plan?.features ?? [])],
        is_active: store.is_active,
    });
    const storeName = store.trade_name || store.legal_name;
    const selectedPlan = plans.find((plan) => plan.id === Number(form.data.plan_id));
    const inheritedFeatures = selectedPlan?.features ?? [];
    const selectedFeatures = form.data.plan_features_override ?? [];

    function submit(event: React.FormEvent) {
        event.preventDefault();
        form.put(`/${prefix}/lojas/${store.id}`, { preserveScroll: true });
    }

    function toggleFeature(feature: string) {
        if (inheritsPlan) return;
        const next = new Set(selectedFeatures);
        if (next.has(feature)) next.delete(feature); else next.add(feature);
        form.setData('plan_features_override', [...next]);
    }

    return (
        <PlatformAdminLayout title="Detalhes da loja">
            <Head title={`${storeName} · Administração`} />
            <div className="mb-6"><Link href={`/${prefix}/lojas`} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-violet-700"><ArrowLeft aria-hidden="true" className="h-3.5 w-3.5" /> Voltar às lojas</Link></div>
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex min-w-0 items-center gap-4">{store.logo_url ? <img src={store.logo_url} alt={`Logo de ${storeName}`} className="h-12 w-12 shrink-0 rounded-2xl border border-slate-100 object-cover" /> : <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700"><Store aria-hidden="true" className="h-5 w-5" /></div>}<div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-xl font-extrabold tracking-tight text-slate-950">{storeName}</h2><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${store.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{store.is_active ? 'Acesso liberado' : 'Acesso bloqueado'}</span></div><p className="mt-1 text-xs text-slate-500">{store.document_number} · Cadastro em {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(store.created_at))}</p></div></div>
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2"><Users aria-hidden="true" className="h-4 w-4 text-slate-500" /><span className="text-xs font-bold text-slate-800">{users.length} usuário(s)</span></div>
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-[1fr_0.85fr]">
                <form onSubmit={submit} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex items-start justify-between gap-3"><div><h3 className="text-sm font-extrabold text-slate-900">Plano e permissões</h3><p className="mt-1 text-[11px] text-slate-500">Ajuste a assinatura e os recursos liberados para esta loja.</p></div><ShieldCheck aria-hidden="true" className="h-5 w-5 text-violet-600" /></div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="text-[11px] font-bold text-slate-700">Plano<select value={form.data.plan_id} onChange={(event) => form.setData('plan_id', event.target.value ? Number(event.target.value) : '')} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"><option value="">Sem plano</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}{plan.is_active ? '' : ' · inativo'}</option>)}</select>{form.errors.plan_id && <span className="mt-1 block text-[10px] text-rose-600">{form.errors.plan_id}</span>}</label>
                        <label className="text-[11px] font-bold text-slate-700">Preço mensal personalizado<input type="number" min="0" step="0.01" value={form.data.plan_price_override} onChange={(event) => form.setData('plan_price_override', event.target.value)} placeholder="Usar preço do plano" className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />{form.errors.plan_price_override && <span className="mt-1 block text-[10px] text-rose-600">{form.errors.plan_price_override}</span>}</label>
                        <label className="text-[11px] font-bold text-slate-700">Vencimento<input type="date" value={form.data.plan_expires_at} onChange={(event) => form.setData('plan_expires_at', event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />{form.errors.plan_expires_at && <span className="mt-1 block text-[10px] text-rose-600">{form.errors.plan_expires_at}</span>}</label>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5"><input type="checkbox" checked={form.data.is_active} onChange={(event) => form.setData('is_active', event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-violet-700 focus:ring-violet-500" /><span><span className="block text-[11px] font-bold text-slate-800">Acesso da loja</span><span className="mt-0.5 block text-[10px] text-slate-500">{form.data.is_active ? 'Loja pode entrar no sistema' : 'Loja bloqueada para novos acessos'}</span></span></label>
                    </div>
                    {form.errors.plan_expires_at && <p className="mt-1 text-[10px] text-rose-600">{form.errors.plan_expires_at}</p>}
                    <div className="mt-6 border-t border-slate-100 pt-5">
                        <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-xs font-extrabold text-slate-900">Recursos liberados</h4><p className="mt-1 text-[10px] text-slate-500">Defina uma exceção para esta loja ou herde os recursos do plano.</p></div><label className="inline-flex cursor-pointer items-center gap-2 text-[10px] font-bold text-violet-700"><input type="checkbox" checked={inheritsPlan} onChange={(event) => { const inherit = event.target.checked; setInheritsPlan(inherit); form.setData('plan_features_override', inherit ? null : [...inheritedFeatures]); }} className="h-3.5 w-3.5 rounded border-slate-300 text-violet-700 focus:ring-violet-500" /> Herdar do plano</label></div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">{Object.entries(permissionGroups).map(([group, items]) => <div key={group} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3"><p className="mb-2 text-[9px] font-extrabold uppercase tracking-wider text-slate-500">{group}</p><div className="space-y-2">{items.map((permission) => <label key={permission.key} className={`flex items-center gap-2 text-[10px] font-medium ${inheritsPlan ? 'text-slate-400' : 'text-slate-700'}`}><input type="checkbox" disabled={inheritsPlan} checked={inheritsPlan ? inheritedFeatures.includes(permission.key) : selectedFeatures.includes(permission.key)} onChange={() => toggleFeature(permission.key)} className="h-3.5 w-3.5 rounded border-slate-300 text-violet-700 focus:ring-violet-500 disabled:opacity-50" />{permission.label}</label>)}</div></div>)}</div>
                        {form.errors.plan_features_override && <p className="mt-2 text-[10px] text-rose-600">{form.errors.plan_features_override}</p>}
                    </div>
                    <div className="mt-6 w-full border-t border-slate-100 pt-5"><button disabled={form.processing} className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-violet-700 px-4 text-xs font-bold text-white transition hover:bg-violet-800 disabled:opacity-50">Salvar</button></div>
                </form>

                <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="text-sm font-extrabold text-slate-900">Usuários da loja</h3><p className="mt-1 text-[10px] text-slate-500">Último acesso e gerenciamento individual.</p></div><Users aria-hidden="true" className="h-4 w-4 text-slate-400" /></div>
                    <div className="divide-y divide-slate-100">{users.map((user) => <div key={user.id} className="p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-bold text-slate-800">{user.name}</p><p className="mt-1 truncate text-[10px] text-slate-500">@{user.login} · {user.role_relation?.name ?? (user.role === 'admin' ? 'Administrador' : 'Operador')}</p><p className="mt-1.5 flex items-center gap-1 text-[9px] text-slate-400"><CalendarClock aria-hidden="true" className="h-3 w-3" />{dateTime(user.last_access_at)}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-bold ${user.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{user.is_active ? 'Ativo' : 'Bloqueado'}</span></div>
                            <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => router.patch(`/${prefix}/usuarios/${user.id}/acesso`, {}, { preserveScroll: true })} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[9px] font-bold text-slate-700 hover:border-violet-300 hover:text-violet-700">{user.is_active ? <LockKeyhole aria-hidden="true" className="h-3 w-3" /> : <CircleCheck aria-hidden="true" className="h-3 w-3" />}{user.is_active ? 'Bloquear' : 'Liberar'}</button><button disabled={!user.is_active} onClick={() => { if (window.confirm(`Acessar o CoelhoPDV como ${user.name}? A sessão será registrada para auditoria.`)) router.post(`/${prefix}/usuarios/${user.id}/acessar`); }} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-700 px-2.5 text-[9px] font-bold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-40"><Play aria-hidden="true" className="h-3 w-3" /> Acessar como usuário</button></div>
                        </div>)}{users.length === 0 && <div className="px-5 py-12 text-center"><Users aria-hidden="true" className="mx-auto h-5 w-5 text-slate-300" /><p className="mt-2 text-xs text-slate-500">Nenhum usuário vinculado.</p></div>}</div>
                </section>
            </div>
        </PlatformAdminLayout>
    );
}
