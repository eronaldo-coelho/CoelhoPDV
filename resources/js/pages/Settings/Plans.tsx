import React from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/components/AppLayout';
import { Check, Crown, Sparkles, Users } from 'lucide-react';
import { formatBRL } from '@/lib/format';

interface Plan {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    price: number;
    features: string[];
    max_users: number | null;
}

interface Props {
    plans: Plan[];
    currentPlanId: number | null;
    currentUserCount: number;
    permissionLabels: Record<string, string>;
}

export default function PlansPage({ plans, currentPlanId, currentUserCount, permissionLabels }: Props) {
    const selectPlan = (planId: number) => {
        router.post('/configuracoes/planos/selecionar', { plan_id: planId });
    };

    return (
        <AppLayout title="Planos">
            <Head title="Planos" />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 sm:p-6">
                <div className="grid gap-6 md:grid-cols-3">
                    {plans.map((plan) => {
                        const isCurrent = plan.id === currentPlanId;
                        const exceedsUserLimit = plan.max_users !== null && currentUserCount > plan.max_users;
                        return (
                            <div
                                key={plan.id}
                                className={`flex flex-col justify-between rounded-3xl border p-6 shadow-sm transition ${
                                    isCurrent
                                        ? 'border-violet-600 bg-violet-50/30 ring-2 ring-violet-600/20'
                                        : 'border-slate-200 bg-white'
                                }`}
                            >
                                <div>
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-lg font-bold text-slate-900">{plan.name}</h2>
                                        {isCurrent ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-1 text-xs font-semibold text-white">
                                                <Crown className="h-3.5 w-3.5" /> Plano Atual
                                            </span>
                                        ) : plan.slug === 'profissional' ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                                                <Sparkles className="h-3.5 w-3.5" /> Popular
                                            </span>
                                        ) : null}
                                    </div>
                                    <p className="mt-2 text-xs text-slate-500">{plan.description}</p>
                                    <div className="mt-4 flex items-baseline gap-1">
                                        <span className="text-3xl font-extrabold text-slate-900">
                                            {formatBRL(Number(plan.price))}
                                        </span>
                                        <span className="text-xs text-slate-500">/mês</span>
                                    </div>
                                    <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                        <Users className="h-4 w-4 text-slate-400" />
                                        {plan.max_users === null
                                            ? 'Usuários ilimitados'
                                            : `Até ${plan.max_users} usuários`}
                                    </div>

                                    <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                                        {(plan.features || []).map((feat) => (
                                            <li key={feat} className="flex items-center gap-2 text-xs text-slate-700">
                                                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                                                <span>{permissionLabels[feat] ?? feat}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <button
                                    type="button"
                                    disabled={isCurrent || exceedsUserLimit}
                                    onClick={() => selectPlan(plan.id)}
                                    title={exceedsUserLimit ? 'Remova usuários da loja antes de selecionar este plano.' : undefined}
                                    className={`mt-6 w-full rounded-xl py-2.5 text-sm font-semibold transition ${
                                        isCurrent
                                            ? 'cursor-default bg-slate-200 text-slate-500'
                                            : exceedsUserLimit
                                                ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                                                : 'bg-slate-900 text-white hover:bg-slate-800'
                                    }`}
                                >
                                    {isCurrent ? 'Plano Ativo' : exceedsUserLimit ? 'Limite abaixo dos usuários atuais' : 'Selecionar Plano'}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </AppLayout>
    );
}
