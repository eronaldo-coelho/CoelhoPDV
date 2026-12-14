<?php

namespace App\Http\Middleware;

use App\Models\Order;
use App\Models\Product;
use App\Models\StorePrinterConfig;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();
        $store = $user?->store?->loadMissing('plan');
        $permissions = $user ? $user->getEffectivePermissions() : [];

        $printerConfig = $user?->store_id
            ? StorePrinterConfig::where('store_id', $user->store_id)->first()
            : null;

        return [
            ...parent::share($request),
            'appName' => config('app.name', 'CoelhoPDV'),
            'platformAdmin' => [
                'authenticated' => (bool) $request->session()->get(config('platform_admin.session_key')),
                'impersonating' => $request->session()->has(config('platform_admin.impersonation_key')),
                'routePrefix' => config('platform_admin.route_prefix', 'admin'),
            ],
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'login' => $user->login,
                    'email' => $user->email,
                    'role' => $user->role,
                    'role_id' => $user->role_id,
                    'role_name' => $user->roleRelation?->name ?? ($user->role === 'admin' ? 'Administrador' : 'Operador'),
                    'is_admin' => $user->role === 'admin' || (bool) $user->roleRelation?->is_admin,
                    'store_id' => $user->store_id,
                ] : null,
                'store' => $store,
                'plan' => $store?->plan,
                'permissions' => $permissions,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'lastOrder' => fn () => $request->session()->get('lastOrder'),
                'lastKitchenTicket' => fn () => $request->session()->get('lastKitchenTicket'),
                'nfePdfUrl' => fn () => $request->session()->get('nfePdfUrl'),
            ],
            'badges' => fn () => $user ? [
                'activeDeliveries' => Order::where('channel', 'delivery')
                    ->whereIn('status', ['pending', 'preparing', 'ready_for_delivery', 'out_for_delivery'])
                    ->count(),
                'lowStock' => Product::where('track_stock', true)
                    ->whereColumn('stock_quantity', '<=', 'min_stock')
                    ->count(),
            ] : ['activeDeliveries' => 0, 'lowStock' => 0],
            'printerConfig' => $printerConfig ? [
                'pdv_printer' => $printerConfig->pdv_printer,
                'delivery_printer' => $printerConfig->delivery_printer,
                'kitchen_printer' => $printerConfig->kitchen_printer,
                'paper_width' => $printerConfig->paper_width,
                'auto_print' => (bool) $printerConfig->auto_print,
            ] : null,
        ];
    }
}
