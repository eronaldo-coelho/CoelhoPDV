import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AppLayout from '@/components/AppLayout';
import {
    Users,
    Shield,
    UserPlus,
    Plus,
    Pencil,
    Trash2,
    CheckCircle2,
    XCircle,
    Lock,
    X,
} from 'lucide-react';

interface UserItem {
    id: number;
    name: string;
    login: string;
    role: string;
    role_id: number | null;
    role_name: string;
    is_active: boolean;
    created_at?: string;
}

interface RoleItem {
    id: number;
    name: string;
    slug: string;
    permissions: string[];
    is_admin: boolean;
    users_count: number;
}

interface PermissionOption {
    key: string;
    label: string;
    group: string;
    in_plan: boolean;
}

interface Props {
    users: UserItem[];
    roles: RoleItem[];
    availablePermissions: PermissionOption[];
    maxUsers: number | null;
}

export default function UsersPage({ users, roles, availablePermissions, maxUsers }: Props) {
    const userLimitReached = maxUsers !== null && users.length >= maxUsers;
    const [tab, setTab] = useState<'users' | 'roles'>('users');
    const [userModalOpen, setUserModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserItem | null>(null);

    const [roleModalOpen, setRoleModalOpen] = useState(false);
    const [editingRole, setEditingRole] = useState<RoleItem | null>(null);

    const userForm = useForm({
        name: '',
        login: '',
        password: '',
        role_id: roles[0]?.id ? String(roles[0].id) : '',
        is_active: true,
    });

    const roleForm = useForm({
        name: '',
        is_admin: false,
        permissions: [] as string[],
    });

    const openCreateUser = () => {
        setEditingUser(null);
        userForm.setData({
            name: '',
            login: '',
            password: '',
            role_id: roles[0]?.id ? String(roles[0].id) : '',
            is_active: true,
        });
        userForm.clearErrors();
        setUserModalOpen(true);
    };

    const openEditUser = (u: UserItem) => {
        setEditingUser(u);
        userForm.setData({
            name: u.name,
            login: u.login,
            password: '',
            role_id: u.role_id ? String(u.role_id) : (roles[0]?.id ? String(roles[0].id) : ''),
            is_active: u.is_active,
        });
        userForm.clearErrors();
        setUserModalOpen(true);
    };

    const submitUser = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingUser) {
            userForm.put(`/configuracoes/usuarios/${editingUser.id}`, {
                onSuccess: () => setUserModalOpen(false),
            });
        } else {
            userForm.post('/configuracoes/usuarios', {
                onSuccess: () => setUserModalOpen(false),
            });
        }
    };

    const deleteUser = (u: UserItem) => {
        if (!confirm(`Remover o usuário "${u.name}"?`)) return;
        router.delete(`/configuracoes/usuarios/${u.id}`);
    };

    const openCreateRole = () => {
        setEditingRole(null);
        roleForm.setData({
            name: '',
            is_admin: false,
            permissions: ['dashboard'],
        });
        roleForm.clearErrors();
        setRoleModalOpen(true);
    };

    const openEditRole = (r: RoleItem) => {
        setEditingRole(r);
        roleForm.setData({
            name: r.name,
            is_admin: r.is_admin,
            permissions: r.permissions || [],
        });
        roleForm.clearErrors();
        setRoleModalOpen(true);
    };

    const togglePermission = (key: string) => {
        const current = roleForm.data.permissions;
        if (current.includes(key)) {
            roleForm.setData('permissions', current.filter((p) => p !== key));
        } else {
            roleForm.setData('permissions', [...current, key]);
        }
    };

    const submitRole = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingRole) {
            roleForm.put(`/configuracoes/funcoes/${editingRole.id}`, {
                onSuccess: () => setRoleModalOpen(false),
            });
        } else {
            roleForm.post('/configuracoes/funcoes', {
                onSuccess: () => setRoleModalOpen(false),
            });
        }
    };

    const deleteRole = (r: RoleItem) => {
        if (!confirm(`Remover a função "${r.name}"?`)) return;
        router.delete(`/configuracoes/funcoes/${r.id}`);
    };

    return (
        <AppLayout title="Usuários e Funções">
            <Head title="Usuários e Funções" />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-4 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex gap-2">
                        {maxUsers !== null && (
                            <span className="self-center text-xs text-slate-500">
                                {users.length}/{maxUsers} usuários no plano
                            </span>
                        )}
                        {tab === 'users' ? (
                            <button
                                onClick={openCreateUser}
                                disabled={userLimitReached}
                                title={userLimitReached ? 'O limite de usuários do plano foi atingido.' : undefined}
                                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <UserPlus className="h-4 w-4" />
                                Novo Usuário
                            </button>
                        ) : (
                            <Link
                                href="/configuracoes/funcoes/criar"
                                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
                            >
                                <Plus className="h-4 w-4" />
                                Nova Função
                            </Link>
                        )}
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 border-b border-slate-200">
                    <button
                        onClick={() => setTab('users')}
                        className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                            tab === 'users'
                                ? 'border-slate-900 text-slate-900'
                                : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        <Users className="h-4 w-4" />
                        Usuários ({users.length})
                    </button>
                    <button
                        onClick={() => setTab('roles')}
                        className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                            tab === 'roles'
                                ? 'border-slate-900 text-slate-900'
                                : 'border-transparent text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        <Shield className="h-4 w-4" />
                        Funções e Permissões ({roles.length})
                    </button>
                </div>

                {tab === 'users' ? (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Nome</th>
                                    <th className="px-4 py-3">Login</th>
                                    <th className="px-4 py-3">Função</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Ações</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {users.map((u) => (
                                    <tr key={u.id} className="hover:bg-slate-50/60">
                                        <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                                        <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.login}</td>
                                        <td className="px-4 py-3">
                                            <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                                                {u.role_name}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            {u.is_active ? (
                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                                                    <CheckCircle2 className="h-3.5 w-3.5" /> Ativo
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                                                    <XCircle className="h-3.5 w-3.5" /> Inativo
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex gap-1">
                                                <button
                                                    onClick={() => openEditUser(u)}
                                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                    title="Editar"
                                                >
                                                    <Pencil className="h-4 w-4" />
                                                </button>
                                                <button
                                                    onClick={() => deleteUser(u)}
                                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                                    title="Excluir"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {roles.map((r) => (
                            <div
                                key={r.id}
                                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                            >
                                <div>
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="font-bold text-slate-900">{r.name}</h3>
                                            <p className="text-xs text-slate-500">
                                                {r.users_count} usuário(s) vinculado(s)
                                            </p>
                                        </div>
                                        {r.is_admin && (
                                            <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                                                Admin
                                            </span>
                                        )}
                                    </div>
                                    <div className="mt-4 flex flex-wrap gap-1.5">
                                        {r.is_admin ? (
                                            <span className="text-xs text-slate-600">
                                                Acesso total aos módulos do plano
                                            </span>
                                        ) : (
                                            (r.permissions || []).map((p) => {
                                                const meta = availablePermissions.find((ap) => ap.key === p);
                                                return (
                                                    <span
                                                        key={p}
                                                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                                    >
                                                        {meta?.label ?? p}
                                                    </span>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                                <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
                                    <Link
                                        href={`/configuracoes/funcoes/${r.id}/editar`}
                                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                    >
                                        <Pencil className="h-3.5 w-3.5" /> Editar
                                    </Link>
                                    <button
                                        onClick={() => deleteRole(r)}
                                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" /> Excluir
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Modal Usuário */}
            {userModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-slate-900">
                                {editingUser ? 'Editar Usuário' : 'Novo Usuário'}
                            </h2>
                            <button onClick={() => setUserModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <form onSubmit={submitUser} className="space-y-4">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Nome</label>
                                <input
                                    type="text"
                                    value={userForm.data.name}
                                    onChange={(e) => userForm.setData('name', e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    required
                                />
                                {userForm.errors.name && <p className="mt-1 text-xs text-rose-600">{userForm.errors.name}</p>}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Login de Acesso</label>
                                <input
                                    type="text"
                                    value={userForm.data.login}
                                    onChange={(e) => userForm.setData('login', e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    required
                                />
                                {userForm.errors.login && <p className="mt-1 text-xs text-rose-600">{userForm.errors.login}</p>}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">
                                    Senha {editingUser && '(deixe em branco para manter)'}
                                </label>
                                <input
                                    type="password"
                                    value={userForm.data.password}
                                    onChange={(e) => userForm.setData('password', e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    required={!editingUser}
                                />
                                {userForm.errors.password && <p className="mt-1 text-xs text-rose-600">{userForm.errors.password}</p>}
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Função</label>
                                <select
                                    value={userForm.data.role_id}
                                    onChange={(e) => userForm.setData('role_id', e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    required
                                >
                                    {roles.map((r) => (
                                        <option key={r.id} value={r.id}>
                                            {r.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <label className="flex items-center gap-2 text-sm text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={userForm.data.is_active}
                                    onChange={(e) => userForm.setData('is_active', e.target.checked)}
                                    className="rounded border-slate-300"
                                />
                                Usuário ativo
                            </label>
                            <div className="flex w-full flex-col-reverse gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setUserModalOpen(false)}
                                    className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={userForm.processing}
                                    className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                                >
                                    Salvar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Função */}
            {roleModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
                    <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
                        <div className="mb-4 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-slate-900">
                                {editingRole ? 'Editar Função' : 'Nova Função'}
                            </h2>
                            <button onClick={() => setRoleModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-5 w-5" />
                            </button>
                        </div>
                        <form onSubmit={submitRole} className="space-y-4">
                            <div>
                                <label className="mb-1 block text-xs font-semibold text-slate-700">Nome da Função</label>
                                <input
                                    type="text"
                                    value={roleForm.data.name}
                                    onChange={(e) => roleForm.setData('name', e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                                    required
                                />
                                {roleForm.errors.name && <p className="mt-1 text-xs text-rose-600">{roleForm.errors.name}</p>}
                            </div>
                            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
                                <input
                                    type="checkbox"
                                    checked={roleForm.data.is_admin}
                                    onChange={(e) => roleForm.setData('is_admin', e.target.checked)}
                                    className="rounded border-slate-300"
                                />
                                Administrador (acesso total ao plano da loja)
                            </label>

                            {!roleForm.data.is_admin && (
                                <div className="space-y-2">
                                    <label className="block text-xs font-semibold uppercase text-slate-500">
                                        Módulos Permitidos
                                    </label>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {availablePermissions.map((perm) => (
                                            <label
                                                key={perm.key}
                                                className={`flex items-center justify-between rounded-xl border p-2.5 text-xs ${
                                                    perm.in_plan
                                                        ? 'border-slate-200 bg-white'
                                                        : 'border-slate-100 bg-slate-50 opacity-60'
                                                }`}
                                            >
                                                <span className="flex items-center gap-2 font-medium text-slate-700">
                                                    <input
                                                        type="checkbox"
                                                        disabled={!perm.in_plan}
                                                        checked={roleForm.data.permissions.includes(perm.key)}
                                                        onChange={() => togglePermission(perm.key)}
                                                        className="rounded border-slate-300"
                                                    />
                                                    {perm.label}
                                                </span>
                                                {!perm.in_plan && <Lock className="h-3.5 w-3.5 text-slate-400" />}
                                            </label>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex w-full flex-col-reverse gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setRoleModalOpen(false)}
                                    className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={roleForm.processing}
                                    className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                                >
                                    Salvar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
