<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePlatformAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! (bool) $request->session()->get(config('platform_admin.session_key'))) {
            return redirect()->route('platform-admin.login');
        }

        return $next($request);
    }
}
