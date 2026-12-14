<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('menu-import', function (Request $request): array {
            $userKey = (string) ($request->user()?->getAuthIdentifier() ?? 'guest');
            $requestKey = $userKey.'|'.$request->ip();

            return [
                Limit::perMinute(2)->by($requestKey.':minute'),
                Limit::perHour(8)->by($requestKey.':hour'),
            ];
        });
    }
}
