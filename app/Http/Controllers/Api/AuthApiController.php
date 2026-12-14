<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoginLog;
use App\Models\User;
use App\Support\Permissions;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthApiController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'usuario' => ['required', 'string'],
            'senha' => ['required', 'string'],
        ]);

        $user = User::query()->where('login', $data['usuario'])->where('is_active', true)->first();
        if (! $user || ! Hash::check($data['senha'], $user->password)) {
            return response()->json(['message' => 'Usuário ou senha inválidos, ou usuário inativo.'], 401);
        }
        $user->load(['store.plan', 'roleRelation']);
        if (! $user->store || ! $user->store->is_active || ($user->store->plan_expires_at && $user->store->plan_expires_at->isPast())) {
            return response()->json(['message' => 'Sua loja está inativa. Entre em contato com o suporte.'], 403);
        }

        $token = $user->createToken('coelho-app', $user->getEffectivePermissions())->plainTextToken;
        LoginLog::create([
            'store_id' => $user->store_id,
            'user_id' => $user->id,
            'login' => $user->login,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'logged_in_at' => now('America/Sao_Paulo'),
        ]);

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'usuario' => $this->usuarioPayload($user),
            'loja' => $this->lojaPayload($user->store),
            'permissoes' => $user->getEffectivePermissions(),
            'modulos' => $this->modulos($user),
        ]);
    }

    public function user(Request $request)
    {
        $user = $request->user()->load(['store.plan', 'roleRelation']);

        return response()->json([
            'usuario' => $this->usuarioPayload($user),
            'loja' => $this->lojaPayload($user->store),
            'permissoes' => $user->getEffectivePermissions(),
            'modulos' => $this->modulos($user),
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logout realizado com sucesso.']);
    }

    private function usuarioPayload($user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'login' => $user->login,
            'email' => $user->email,
            'role' => $user->role,
            'role_id' => $user->role_id,
            'is_admin' => $user->role === 'admin' || (bool) ($user->roleRelation?->is_admin),
            'is_active' => (bool) $user->is_active,
        ];
    }

    private function lojaPayload($store): array
    {
        return [
            'id' => $store?->id,
            'trade_name' => $store?->trade_name,
            'legal_name' => $store?->legal_name,
            'document_number' => $store?->document_number,
            'is_active' => (bool) $store?->is_active,
            'plan' => $store?->plan ? [
                'id' => $store->plan->id,
                'name' => $store->plan->name,
                'slug' => $store->plan->slug,
                'features' => $store->plan_features_override ?? $store->plan->features ?? [],
            ] : null,
            'primary_color' => $store?->primary_color,
            'background_color' => $store?->background_color,
            'sidebar_color' => $store?->sidebar_color,
            'accent_color' => $store?->accent_color,
            'logo_url' => $store?->logo_url,
        ];
    }

    private function modulos($user): array
    {
        $perms = $user->getEffectivePermissions();

        return [
            'pdv' => in_array('pdv', $perms, true),
            'delivery' => in_array('delivery', $perms, true),
            'estoque' => in_array('inventory', $perms, true),
            'salao' => in_array('salao', $perms, true),
            'garcom' => in_array('garcom', $perms, true),
            'clientes' => in_array('customers', $perms, true),
            'cupons' => in_array('coupons', $perms, true),
            'caixa' => in_array('caixa', $perms, true),
            'acesso_total' => $user->role === 'admin' || (bool) ($user->roleRelation?->is_admin),
            'permissoes_disponiveis' => Permissions::keys(),
        ];
    }
}
