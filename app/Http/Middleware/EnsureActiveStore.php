<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveStore
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $hasSession = $request->hasSession();
        $isPlatformImpersonation = $hasSession
            && (bool) $request->session()->get(config('platform_admin.session_key'))
            && $request->session()->has(config('platform_admin.impersonation_key'));
        $store = $user?->store;
        $storeIsUnavailable = $store && (! $store->is_active || ($store->plan_expires_at && $store->plan_expires_at->isPast()));
        $unavailableMessage = ! $user?->is_active
            ? 'O acesso deste usuário está bloqueado.'
            : (! $user?->store_id
                ? 'Esta conta não está vinculada a uma loja ativa.'
                : 'O acesso desta loja está suspenso ou vencido. Entre em contato com o suporte.');

        if ($user && (! $user->is_active || ! $user->store_id || ($storeIsUnavailable && ! $isPlatformImpersonation))) {
            if ($request->expectsJson() || $request->is('api/*')) {
                $user->currentAccessToken()?->delete();

                return response()->json([
                    'message' => $unavailableMessage,
                ], 403);
            }

            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login')->withErrors([
                'login' => $unavailableMessage,
            ]);
        }

        return $next($request);
    }
}
