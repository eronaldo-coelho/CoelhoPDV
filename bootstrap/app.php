<?php

use App\Http\Middleware\AuditPlatformImpersonation;
use App\Http\Middleware\CheckPermission;
use App\Http\Middleware\EnsureActiveStore;
use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\LogApiRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->validateCsrfTokens(except: [
            'whatsapp/webhook',
            'asaas/webhook',
            'api/webhook/asaas',
            'mercadopago/webhook',
        ]);
        $middleware->web(append: [
            HandleInertiaRequests::class,
        ]);
        $middleware->api(append: [
            LogApiRequests::class,
        ]);
        $middleware->alias([
            'permission' => CheckPermission::class,
            'platform.admin' => EnsurePlatformAdmin::class,
            'platform.impersonation.audit' => AuditPlatformImpersonation::class,
            'store.active' => EnsureActiveStore::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
