<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $user = $request->user();

        if (! $user || ! collect(explode('|', $permission))->some(fn (string $required) => $user->hasPermission($required))) {
            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return response()->json([
                    'message' => 'Você não tem permissão para acessar este recurso.',
                ], 403);
            }

            return Inertia::render('Errors/Forbidden', [
                'requiredPermission' => $permission,
            ])->toResponse($request)->setStatusCode(403);
        }

        return $next($request);
    }
}
