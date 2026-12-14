import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AppLayout from '@/components/AppLayout';
import { ArrowLeft, CheckSquare, Lock, Shield } from 'lucide-react';

interface PermissionOption {
    key: string;
    label: string;
    group: string;
    in_plan: boolean;
}

interface RoleItem {
    id: number;
    name: string;
    is_admin: boolean;
    permissions: string[];
}

interface Props {
    role: RoleItem | null;
    availablePermissions: PermissionOption[];
}

export default function RoleForm({ role, availablePermissions }: Props) {
    const { data, setData, post, put, processing, errors } = useForm({
        name: role?.name ?? '',
        is_admin: role?.is_admin ?? false,
        permissions: role?.permissions ?? ['dashboard'],
    });

    const groups = Array.from(new Set(availablePermissions.map((p) => p.group)));

    const togglePermission = (key: string) => {
        if (data.permissions.includes(key)) {
            setData('permissions', data.permissions.filter((p) => p !== key));
        } else {
            setData('permissions', [...data.permissions, key]);
        }
    };

    const toggleGroup = (groupName: string) => {
        const groupKeys = availablePermissions
            .filter((p) => p.group === groupName && p.in_plan)
            .map((p) => p.key);
        const allSelected = groupKeys.every((k) => data.permissions.includes(k));
        if (allSelected) {
            setData('permissions', data.permissions.filter((k) => !groupKeys.includes(k)));
        } else {
            setData('permissions', Array.from(new Set([...data.permissions, ...groupKeys])));
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (role) {
            put(`/configuracoes/funcoes/${role.id}`, {
                onSuccess: () => {
                    window.location.href = '/configuracoes/usuarios';
                },
            });
        } else {
            post('/configuracoes/funcoes', {
                onSuccess: () => {
                    window.location.href = '/configuracoes/usuarios';
                },
            });
        }
    };

    return (
        <AppLayout title={role ? `Editar Função: ${role.name}` : 'Nova Função'}>
            <Head title={role ? `Editar Função: ${role.name}` : 'Nova Função'} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 p-4 sm:p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/configuracoes/usuarios"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-6">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                        <div>
                            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
                                Nome da Função *
                            </label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="Ex: Operador de Caixa, Atendente Delivery..."
                                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                                required
                            />
                            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name}</p>}
                        </div>

                        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm font-semibold text-slate-800 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={data.is_admin}
                                onChange={(e) => setData('is_admin', e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300"
                            />
                            <Shield className="h-4 w-4 text-violet-600" />
                            Administrador (libera automaticamente todas as opções do plano da loja)
                        </label>
                    </div>

                    {!data.is_admin && (
                        <div className="space-y-4">
                            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                                Opções e Subopções do Menu Lateral
                            </h2>
                            <div className="grid gap-4 md:grid-cols-2">
                                {groups.map((group) => {
                                    const items = availablePermissions.filter((p) => p.group === group);
                                    const selectable = items.filter((p) => p.in_plan);
                                    const allSelected =
                                        selectable.length > 0 &&
                                        selectable.every((p) => data.permissions.includes(p.key));

                                    return (
                                        <div
                                            key={group}
                                            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                        >
                                            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                                                <h3 className="font-bold text-slate-900">{group}</h3>
                                                {selectable.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleGroup(group)}
                                                        className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-violet-700"
                                                    >
                                                        <CheckSquare className="h-3.5 w-3.5" />
                                                        {allSelected ? 'Desmarcar' : 'Marcar tudo'}
                                                    </button>
                                                )}
                                            </div>
                                            <div className="space-y-2">
                                                {items.map((perm) => (
                                                    <label
                                                        key={perm.key}
                                                        className={`flex items-center justify-between rounded-xl border p-3 text-sm transition ${
                                                            perm.in_plan
                                                                ? 'cursor-pointer border-slate-200 hover:bg-slate-50'
                                                                : 'cursor-not-allowed border-slate-100 bg-slate-50 opacity-60'
                                                        }`}
                                                    >
                                                        <span className="flex items-center gap-2.5 font-medium text-slate-800">
                                                            <input
                                                                type="checkbox"
                                                                disabled={!perm.in_plan}
                                                                checked={data.permissions.includes(perm.key)}
                                                                onChange={() => togglePermission(perm.key)}
                                                                className="h-4 w-4 rounded border-slate-300"
                                                            />
                                                            {perm.label}
                                                        </span>
                                                        {!perm.in_plan && (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                                                <Lock className="h-3.5 w-3.5" /> Plano
                                                            </span>
                                                        )}
                                                    </label>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <div className="flex w-full flex-col-reverse gap-3">
                        <Link
                            href="/configuracoes/usuarios"
                            className="w-full rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            Cancelar
                        </Link>
                        <button
                            type="submit"
                            disabled={processing}
                            className="inline-flex w-full items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                        >
                            Salvar
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
