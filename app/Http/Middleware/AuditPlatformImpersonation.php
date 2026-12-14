<?php

namespace App\Http\Middleware;

use App\Models\PlatformAdminAudit;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class AuditPlatformImpersonation
{
    public function handle(Request $request, Closure $next): Response
    {
        $hasSession = $request->hasSession();
        $impersonating = $hasSession
            && (bool) $request->session()->get(config('platform_admin.session_key'))
            && $request->session()->has(config('platform_admin.impersonation_key'));
        $user = $request->user();
        $platformAdmin = $hasSession ? $request->session()->get('platform_admin.username') : null;
        $method = $request->method();

        $response = $next($request);

        if ($impersonating && $user && ! in_array($method, ['GET', 'HEAD', 'OPTIONS'], true)) {
            PlatformAdminAudit::create([
                'admin_login' => $platformAdmin,
                'action' => 'impersonation.action',
                'store_id' => $user->store_id,
                'user_id' => $user->id,
                'subject_type' => 'route',
                'subject_id' => null,
                'details' => [
                    'method' => $method,
                    'route' => $request->route()?->getName(),
                    'path' => Str::limit($request->path(), 255),
                    'status' => $response->getStatusCode(),
                ],
                'ip_address' => $request->ip(),
                'user_agent' => Str::limit((string) $request->userAgent(), 1000),
            ]);
        }

        return $response;
    }
}
