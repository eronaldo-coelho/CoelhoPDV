<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\Store;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class UserManagementController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $store = $user->store()->with('plan')->first();

        $users = User::where('store_id', $store->id)
            ->with('roleRelation')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'login' => $u->login,
                'role' => $u->role,
                'role_id' => $u->role_id,
                'role_name' => $u->roleRelation?->name ?? ($u->role === 'admin' ? 'Administrador' : 'Operador'),
                'is_active' => $u->is_active,
                'created_at' => $u->created_at?->format('d/m/Y'),
            ]);

        $roles = Role::where('store_id', $store->id)
            ->withCount('users')
            ->orderByDesc('is_admin')
            ->orderBy('name')
            ->get();

        $planFeatures = $store->plan?->features ?? Permissions::keys();

        $availablePermissions = collect(Permissions::ALL)
            ->map(fn ($meta, $key) => [
                'key' => $key,
                'label' => $meta['label'],
                'group' => $meta['group'],
                'in_plan' => in_array($key, $planFeatures, true),
            ])
            ->values();

        return Inertia::render('Settings/Users', [
            'users' => $users,
            'roles' => $roles,
            'availablePermissions' => $availablePermissions,
            'maxUsers' => $store->plan?->max_users,
        ]);
    }

    public function storeUser(Request $request): RedirectResponse
    {
        $store = $request->user()->store()->with('plan')->firstOrFail();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'login' => ['required', 'string', 'max:60', 'unique:users,login'],
            'password' => ['required', 'string', 'min:4'],
            'role_id' => ['required', Rule::exists('roles', 'id')->where('store_id', $store->id)],
            'is_active' => ['boolean'],
        ], [
            'name.required' => 'Informe o nome do usuário.',
            'login.required' => 'Informe o login de acesso.',
            'login.unique' => 'Este login já está em uso.',
            'password.required' => 'Informe a senha.',
            'password.min' => 'A senha deve ter pelo menos 4 caracteres.',
            'role_id.required' => 'Selecione uma função.',
        ]);

        $role = Role::where('store_id', $store->id)->findOrFail($data['role_id']);

        /** @return array{created: bool, max_users: int|null} */
        $result = DB::transaction(function () use ($store, $data, $role): array {
            $lockedStore = Store::query()
                ->with('plan')
                ->lockForUpdate()
                ->findOrFail($store->id);
            $userCount = $lockedStore->users()->count();
            $maxUsers = $lockedStore->plan?->max_users;

            if ($maxUsers !== null && $userCount >= $maxUsers) {
                return ['created' => false, 'max_users' => $maxUsers];
            }

            User::create([
                'store_id' => $lockedStore->id,
                'name' => $data['name'],
                'login' => $data['login'],
                'password' => Hash::make($data['password']),
                'role' => $role->is_admin ? 'admin' : 'operator',
                'role_id' => $role->id,
                'is_active' => $data['is_active'] ?? true,
            ]);

            return ['created' => true, 'max_users' => $maxUsers];
        });

        if (! $result['created']) {
            $userLabel = $result['max_users'] === 1 ? 'usuário' : 'usuários';

            return back()->with('error', "Seu plano atual permite no máximo {$result['max_users']} {$userLabel}.");
        }

        return back()->with('success', 'Usuário criado com sucesso.');
    }

    public function updateUser(Request $request, User $user)
    {
        $store = $request->user()->store;
        if ($user->store_id !== $store->id) {
            abort(403);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'login' => ['required', 'string', 'max:60', Rule::unique('users', 'login')->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:4'],
            'role_id' => ['required', Rule::exists('roles', 'id')->where('store_id', $store->id)],
            'is_active' => ['boolean'],
        ]);

        $role = Role::find($data['role_id']);

        $update = [
            'name' => $data['name'],
            'login' => $data['login'],
            'role' => $role?->is_admin ? 'admin' : 'operator',
            'role_id' => $data['role_id'],
            'is_active' => $data['is_active'] ?? true,
        ];

        if (! empty($data['password'])) {
            $update['password'] = Hash::make($data['password']);
        }

        $user->update($update);

        return back()->with('success', 'Usuário atualizado com sucesso.');
    }

    public function destroyUser(Request $request, User $user)
    {
        $store = $request->user()->store;
        if ($user->store_id !== $store->id) {
            abort(403);
        }

        if ($user->id === $request->user()->id) {
            return back()->with('error', 'Você não pode excluir seu próprio usuário.');
        }

        $user->delete();

        return back()->with('success', 'Usuário removido com sucesso.');
    }

    public function createRole(Request $request)
    {
        $store = $request->user()->store()->with('plan')->first();
        $planFeatures = $store->plan?->features ?? Permissions::keys();

        $availablePermissions = collect(Permissions::ALL)
            ->map(fn ($meta, $key) => [
                'key' => $key,
                'label' => $meta['label'],
                'group' => $meta['group'],
                'in_plan' => in_array($key, $planFeatures, true),
            ])
            ->values();

        return Inertia::render('Settings/RoleForm', [
            'role' => null,
            'availablePermissions' => $availablePermissions,
        ]);
    }

    public function editRole(Request $request, Role $role)
    {
        $store = $request->user()->store()->with('plan')->first();
        if ($role->store_id !== $store->id) {
            abort(403);
        }

        $planFeatures = $store->plan?->features ?? Permissions::keys();

        $availablePermissions = collect(Permissions::ALL)
            ->map(fn ($meta, $key) => [
                'key' => $key,
                'label' => $meta['label'],
                'group' => $meta['group'],
                'in_plan' => in_array($key, $planFeatures, true),
            ])
            ->values();

        return Inertia::render('Settings/RoleForm', [
            'role' => $role,
            'availablePermissions' => $availablePermissions,
        ]);
    }

    public function storeRole(Request $request)
    {
        $store = $request->user()->store;

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'permissions' => ['array'],
            'permissions.*' => ['string', Rule::in(Permissions::keys())],
            'is_admin' => ['boolean'],
        ], [
            'name.required' => 'Informe o nome da função.',
        ]);

        $slug = Str::slug($data['name']);
        $exists = Role::where('store_id', $store->id)->where('slug', $slug)->exists();
        if ($exists) {
            $slug .= '-'.Str::random(4);
        }

        Role::create([
            'store_id' => $store->id,
            'name' => $data['name'],
            'slug' => $slug,
            'permissions' => $data['is_admin'] ? Permissions::keys() : ($data['permissions'] ?? []),
            'is_admin' => $data['is_admin'] ?? false,
        ]);

        return back()->with('success', 'Função criada com sucesso.');
    }

    public function updateRole(Request $request, Role $role)
    {
        $store = $request->user()->store;
        if ($role->store_id !== $store->id) {
            abort(403);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'permissions' => ['array'],
            'permissions.*' => ['string', Rule::in(Permissions::keys())],
            'is_admin' => ['boolean'],
        ]);

        $role->update([
            'name' => $data['name'],
            'permissions' => ($data['is_admin'] ?? false) ? Permissions::keys() : ($data['permissions'] ?? []),
            'is_admin' => $data['is_admin'] ?? false,
        ]);

        return back()->with('success', 'Função atualizada com sucesso.');
    }

    public function destroyRole(Request $request, Role $role)
    {
        $store = $request->user()->store;
        if ($role->store_id !== $store->id) {
            abort(403);
        }

        if ($role->users()->exists()) {
            return back()->with('error', 'Não é possível excluir uma função que possui usuários vinculados.');
        }

        $role->delete();

        return back()->with('success', 'Função removida com sucesso.');
    }
}
