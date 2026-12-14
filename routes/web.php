<?php

use App\Http\Controllers\ActivityLogController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\CashRegister\CashRegisterController;
use App\Http\Controllers\Coupons\CouponController;
use App\Http\Controllers\Crm\CustomerAddressController;
use App\Http\Controllers\Crm\CustomerController;
use App\Http\Controllers\Crm\CustomerRecoveryController;
use App\Http\Controllers\Dashboard\DashboardController;
use App\Http\Controllers\Delivery\DeliveryController;
use App\Http\Controllers\Fiscal\NfeController;
use App\Http\Controllers\Inventory\ComplementGroupController;
use App\Http\Controllers\Inventory\InventoryController;
use App\Http\Controllers\Inventory\MenuImportController;
use App\Http\Controllers\Inventory\ProductDescriptionController;
use App\Http\Controllers\Kitchen\KitchenController;
use App\Http\Controllers\Payments\AsaasPaymentController;
use App\Http\Controllers\Payments\AsaasWebhookController;
use App\Http\Controllers\Payments\MercadoPagoOAuthController;
use App\Http\Controllers\Payments\MercadoPagoPointController;
use App\Http\Controllers\Payments\MercadoPagoWebhookController;
use App\Http\Controllers\PlatformAdmin\PlatformAdminController;
use App\Http\Controllers\Pos\OrderPdfController;
use App\Http\Controllers\Pos\PosController;
use App\Http\Controllers\Public\DigitalMenuController;
use App\Http\Controllers\Public\PublicPageController;
use App\Http\Controllers\Public\SitemapController;
use App\Http\Controllers\PurchasingController;
use App\Http\Controllers\Reports\ReportController;
use App\Http\Controllers\SalesHistoryController;
use App\Http\Controllers\Settings\DigitalMenuBannerController;
use App\Http\Controllers\Settings\DigitalMenuSettingsController;
use App\Http\Controllers\Settings\PlanController;
use App\Http\Controllers\Settings\PrinterSettingsController;
use App\Http\Controllers\Settings\StoreSettingsController;
use App\Http\Controllers\Settings\UserManagementController;
use App\Http\Controllers\Tables\RestaurantTableController;
use App\Http\Controllers\Tables\TableSessionController;
use App\Http\Controllers\Waiter\WaiterController;
use App\Http\Controllers\WhatsApp\WhatsAppController;
use App\Services\DigitalMenuResolver;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// SEO Sitemap
Route::get('/sitemap.xml', [SitemapController::class, 'index'])->name('sitemap');

// Public landing & institutional pages (or custom domain / subdomain digital menu)
Route::get('/', function (Request $request) {
    if ($domainStore = DigitalMenuResolver::resolveFromHost($request->getHost())) {
        return app(DigitalMenuController::class)->show($request);
    }

    if (Auth::check()) {
        $user = $request->user();

        if ($user->hasPermission('dashboard')) {
            return app(DashboardController::class)->index($request);
        }

        if ($routeName = $user->firstAccessibleRouteName()) {
            return redirect()->route($routeName);
        }

        return Inertia::render('Errors/Forbidden', [
            'requiredPermission' => 'dashboard',
        ])->toResponse($request)->setStatusCode(403);
    }

    return app(PublicPageController::class)->home();
})->name('home');

// Public Digital Menu (path-based: /loja/{slug} and custom-domain/subdomain root endpoints)
Route::prefix('/loja/{slug}')->name('digital-menu.')->group(function () {
    Route::get('/', [DigitalMenuController::class, 'show'])->name('show');
    Route::post('/frete', [DigitalMenuController::class, 'calculateFreight'])->name('freight');
    Route::post('/cupom', [DigitalMenuController::class, 'validateCoupon'])->name('coupon');
    Route::post('/pedidos/pix', [DigitalMenuController::class, 'createPixOrder'])->name('pix.create');
    Route::post('/pedidos/cartao', [DigitalMenuController::class, 'createCardOrder'])->name('card.create');
    Route::get('/pix/{transaction}/status', [DigitalMenuController::class, 'pixStatus'])->name('pix.status');
});

Route::post('/frete', [DigitalMenuController::class, 'calculateFreight'])->name('digital-menu.host.freight');
Route::post('/cupom', [DigitalMenuController::class, 'validateCoupon'])->name('digital-menu.host.coupon');
Route::post('/pedidos/pix', [DigitalMenuController::class, 'createPixOrder'])->name('digital-menu.host.pix.create');
Route::post('/pedidos/cartao', [DigitalMenuController::class, 'createCardOrder'])->name('digital-menu.host.card.create');
Route::get('/pix/{transaction}/status', [DigitalMenuController::class, 'pixStatus'])->name('digital-menu.host.pix.status');

Route::get('/quem-somos', [PublicPageController::class, 'about'])->name('public.about');
Route::get('/funcionalidades', [PublicPageController::class, 'features'])->name('public.features');
Route::get('/funcionalidades/pdv-e-caixa', [PublicPageController::class, 'featurePos'])->name('public.features.pos');
Route::get('/funcionalidades/delivery-e-frete', [PublicPageController::class, 'featureDelivery'])->name('public.features.delivery');
Route::get('/funcionalidades/whatsapp-ia', [PublicPageController::class, 'featureWhatsapp'])->name('public.features.whatsapp');
Route::get('/funcionalidades/estoque-e-crm', [PublicPageController::class, 'featureInventory'])->name('public.features.inventory');
Route::get('/funcionalidades/emissao-nfce', [PublicPageController::class, 'featureNfce'])->name('public.features.nfce');

Route::get('/segmentos', [PublicPageController::class, 'segments'])->name('public.segments');
Route::get('/segmentos/restaurantes-e-lanchonetes', [PublicPageController::class, 'segmentRestaurants'])->name('public.segments.restaurants');
Route::get('/segmentos/pizzarias-e-delivery', [PublicPageController::class, 'segmentPizzerias'])->name('public.segments.pizzerias');
Route::get('/segmentos/mercados-e-mercearias', [PublicPageController::class, 'segmentMarkets'])->name('public.segments.markets');
Route::get('/segmentos/lojas-e-varejo', [PublicPageController::class, 'segmentRetail'])->name('public.segments.retail');

Route::get('/planos', [PublicPageController::class, 'plans'])->name('public.plans');
Route::get('/contato', [PublicPageController::class, 'contact'])->name('public.contact');
Route::get('/termos-de-uso', [PublicPageController::class, 'terms'])->name('public.terms');
Route::get('/privacidade', [PublicPageController::class, 'privacy'])->name('public.privacy');

Route::prefix(trim((string) config('platform_admin.route_prefix', 'admin'), '/'))
    ->name('platform-admin.')
    ->group(function () {
        Route::get('/entrar', [PlatformAdminController::class, 'showLogin'])->name('login');
        Route::post('/entrar', [PlatformAdminController::class, 'login'])->name('login.attempt');

        Route::middleware('platform.admin')->group(function () {
            Route::post('/sair', [PlatformAdminController::class, 'logout'])->name('logout');
            Route::get('/', [PlatformAdminController::class, 'dashboard'])->name('dashboard');
            Route::get('/recursos', [PlatformAdminController::class, 'resources'])->name('resources');
            Route::get('/notificacoes', [PlatformAdminController::class, 'notificationFeed'])->name('notifications');
            Route::get('/lojas', [PlatformAdminController::class, 'stores'])->name('stores.index');
            Route::get('/lojas/{store}', [PlatformAdminController::class, 'showStore'])->name('stores.show');
            Route::put('/lojas/{store}', [PlatformAdminController::class, 'updateStore'])->name('stores.update');
            Route::get('/planos', [PlatformAdminController::class, 'plans'])->name('plans.index');
            Route::post('/planos', [PlatformAdminController::class, 'savePlan'])->name('plans.store');
            Route::put('/planos/{plan}', [PlatformAdminController::class, 'savePlan'])->name('plans.update');
            Route::delete('/planos/{plan}', [PlatformAdminController::class, 'deletePlan'])->name('plans.destroy');
            Route::get('/usuarios', [PlatformAdminController::class, 'users'])->name('users.index');
            Route::patch('/usuarios/{user}/acesso', [PlatformAdminController::class, 'toggleUser'])->name('users.toggle');
            Route::post('/usuarios/{user}/acessar', [PlatformAdminController::class, 'impersonate'])->name('users.impersonate');
            Route::post('/encerrar-acesso-assistido', [PlatformAdminController::class, 'stopImpersonation'])->name('impersonation.stop');
            Route::post('/backup-mysql', [PlatformAdminController::class, 'backup'])->middleware('throttle:2,10')->name('backup');
            Route::get('/historico', [PlatformAdminController::class, 'audits'])->name('audits.index');
        });
    });

// Guest routes
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.attempt');

    Route::get('/cadastro', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/cadastro', [AuthController::class, 'registerStore'])->name('register.store');
});

// Authenticated multi-store routes
Route::middleware(['auth', 'store.active', 'platform.impersonation.audit'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    Route::get('/dashboard', [DashboardController::class, 'index'])->middleware('permission:dashboard')->name('dashboard');

    Route::middleware('permission:pdv')->group(function () {
        Route::get('/pdv', [PosController::class, 'index'])->name('pos.index');
        Route::post('/pdv/orders', [PosController::class, 'store'])->name('pos.store');
        Route::post('/pdv/orders/point-payment', [MercadoPagoPointController::class, 'storePosOrder'])->name('pos.point-payment');
    });
    Route::get('/orders/{order}/pdf', [OrderPdfController::class, 'show'])
        ->middleware('permission:pdv|delivery|sales.history')
        ->name('orders.pdf');

    Route::middleware('permission:salao')->prefix('mesas')->group(function () {
        Route::get('/', [TableSessionController::class, 'index'])->name('tables.index');
        Route::post('/', [RestaurantTableController::class, 'store'])->name('tables.store');
        Route::put('/{table}', [RestaurantTableController::class, 'update'])->name('tables.update');
        Route::delete('/{table}', [RestaurantTableController::class, 'destroy'])->name('tables.destroy');
        Route::post('/sessoes', [TableSessionController::class, 'store'])->name('tables.sessions.store');
        Route::get('/sessoes/{session}', [TableSessionController::class, 'show'])->name('tables.sessions.show');
        Route::patch('/sessoes/{session}/pessoas', [TableSessionController::class, 'updatePartySize'])->name('tables.sessions.party-size.update');
        Route::post('/sessoes/{session}/tickets', [TableSessionController::class, 'submitTicket'])->name('tables.sessions.tickets.store');
        Route::post('/sessoes/{session}/fechar', [TableSessionController::class, 'close'])->name('tables.sessions.close');
        Route::post('/sessoes/{session}/point-payment', [MercadoPagoPointController::class, 'storeTablePayment'])->name('tables.sessions.point-payment');
    });
    Route::middleware('permission:cozinha')->group(function () {
        Route::get('/cozinha', [KitchenController::class, 'index'])->name('kitchen.index');
        Route::patch('/cozinha/auto-impressao', [KitchenController::class, 'updateAutoPrint'])->name('kitchen.auto-print.update');
        Route::patch('/cozinha/tickets/{ticket}', [TableSessionController::class, 'updateTicketStatus'])->name('kitchen.tickets.status');
    });

    Route::middleware('permission:garcom')->prefix('garcom')->name('waiter.')->group(function () {
        Route::get('/', [WaiterController::class, 'index'])->name('index');
        Route::patch('/tickets/{ticket}/entregar', [WaiterController::class, 'deliver'])->name('tickets.deliver');
    });

    Route::middleware('permission:caixa')->group(function () {
        Route::get('/caixa', [CashRegisterController::class, 'index'])->name('cash.index');
        Route::post('/caixa/abrir', [CashRegisterController::class, 'open'])->name('cash.open');
        Route::post('/caixa/movimento', [CashRegisterController::class, 'storeMovement'])->name('cash.movement');
        Route::post('/caixa/fechar', [CashRegisterController::class, 'close'])->name('cash.close');
    });

    Route::middleware('permission:inventory')->group(function () {
        Route::get('/estoque', [InventoryController::class, 'index'])->name('inventory.index');
        Route::get('/estoque/produtos/modelo.csv', [InventoryController::class, 'productTemplate'])->name('inventory.products.template');
        Route::get('/estoque/produtos/exportar.csv', [InventoryController::class, 'exportProducts'])->name('inventory.products.export');
        Route::post('/estoque/produtos/importar', [InventoryController::class, 'importProducts'])->name('inventory.products.import');
        Route::post('/estoque/importar-cardapio', [MenuImportController::class, 'store'])->middleware('throttle:menu-import')->name('inventory.menu-import.store');
        Route::get('/estoque/importar-cardapio/{menuImportJob}', [MenuImportController::class, 'show'])->name('inventory.menu-import.show');
        Route::get('/estoque/produtos/criar', [InventoryController::class, 'createProduct'])->name('inventory.products.create');
        Route::get('/estoque/produtos/{product}/editar', [InventoryController::class, 'editProduct'])->name('inventory.products.edit');
        Route::post('/estoque/products', [InventoryController::class, 'store'])->name('inventory.store');
        Route::match(['get', 'post'], '/estoque/products/improve-description', ProductDescriptionController::class)
            ->middleware('throttle:10,1')
            ->name('inventory.products.improve-description');
        Route::post('/estoque/products/bulk-destroy', [InventoryController::class, 'bulkDestroy'])->name('inventory.bulk-destroy');
        Route::post('/estoque/products/{product}', [InventoryController::class, 'update'])->name('inventory.update');
        Route::put('/estoque/products/{product}', [InventoryController::class, 'update']);
        Route::delete('/estoque/products/{product}', [InventoryController::class, 'destroy'])->name('inventory.destroy');
        Route::post('/estoque/products/{product}/adjust', [InventoryController::class, 'adjustStock'])->name('inventory.adjust');
        Route::get('/estoque/categorias/criar', [InventoryController::class, 'createCategory'])->name('inventory.categories.create');
        Route::get('/estoque/categorias/{category}/editar', [InventoryController::class, 'editCategory'])->name('inventory.categories.edit');
        Route::post('/estoque/categories', [InventoryController::class, 'storeCategory'])->name('inventory.categories.store');
        Route::post('/estoque/categories/bulk-destroy', [InventoryController::class, 'bulkDestroyCategories'])->name('inventory.categories.bulk-destroy');

        // Complementos
        Route::get('/estoque/complementos', [ComplementGroupController::class, 'index'])->name('inventory.complements.index');
        Route::get('/estoque/complementos/criar', [ComplementGroupController::class, 'create'])->name('inventory.complements.create');
        Route::get('/estoque/complementos/{complementGroup}/editar', [ComplementGroupController::class, 'edit'])->name('inventory.complements.edit');
        Route::post('/estoque/complementos', [ComplementGroupController::class, 'store'])->name('inventory.complements.store');
        Route::put('/estoque/complementos/{complementGroup}', [ComplementGroupController::class, 'update'])->name('inventory.complements.update');
        Route::delete('/estoque/complementos/{complementGroup}', [ComplementGroupController::class, 'destroy'])->name('inventory.complements.destroy');
        Route::put('/estoque/categories/{category}', [InventoryController::class, 'updateCategory'])->name('inventory.categories.update');
        Route::delete('/estoque/categories/{category}', [InventoryController::class, 'destroyCategory'])->name('inventory.categories.destroy');
    });

    Route::middleware('permission:delivery')->group(function () {
        Route::get('/delivery', [DeliveryController::class, 'index'])->name('delivery.index');
        Route::get('/delivery/pending-check', [DeliveryController::class, 'pendingCheck'])->name('delivery.pending-check');
        Route::get('/delivery/novo', [DeliveryController::class, 'create'])->name('delivery.create');
        Route::get('/delivery/area', [DeliveryController::class, 'area'])->name('delivery.area');
        Route::post('/delivery/area', [DeliveryController::class, 'saveArea'])->name('delivery.area.save');
        Route::post('/delivery/orders', [DeliveryController::class, 'store'])->name('delivery.store');
        Route::post('/delivery/orders/point-payment', [MercadoPagoPointController::class, 'storeDeliveryOrder'])->name('delivery.point-payment');
    });

    Route::middleware('permission:delivery.drivers')->get('/delivery/painel-entregador', [DeliveryController::class, 'courier'])->name('delivery.courier.index');
    Route::patch('/delivery/orders/{order}/status', [DeliveryController::class, 'updateStatus'])
        ->middleware('permission:delivery|delivery.drivers')
        ->name('delivery.status');

    Route::middleware('permission:sales.history')->prefix('vendas')->name('sales.')->group(function () {
        Route::get('/', [SalesHistoryController::class, 'index'])->name('index');
        Route::post('/{order}/cancelar', [SalesHistoryController::class, 'cancel'])->name('cancel');
    });

    Route::middleware('permission:purchasing')->prefix('compras')->name('purchases.')->group(function () {
        Route::get('/', [PurchasingController::class, 'index'])->name('index');
        Route::post('/fornecedores', [PurchasingController::class, 'storeSupplier'])->name('suppliers.store');
        Route::put('/fornecedores/{supplier}', [PurchasingController::class, 'updateSupplier'])->name('suppliers.update');
        Route::delete('/fornecedores/{supplier}', [PurchasingController::class, 'destroySupplier'])->name('suppliers.destroy');
        Route::post('/', [PurchasingController::class, 'storePurchase'])->name('store');
        Route::post('/{purchase}/receber', [PurchasingController::class, 'receive'])->name('receive');
    });

    Route::get('/auditoria', [ActivityLogController::class, 'index'])
        ->middleware('permission:activity.logs')
        ->name('activity-logs.index');

    Route::middleware('permission:customers')->group(function () {
        Route::get('/crm/clientes/modelo.csv', [CustomerController::class, 'template'])->name('crm.customers.template');
        Route::get('/crm/clientes/exportar.csv', [CustomerController::class, 'export'])->name('crm.customers.export');
        Route::post('/crm/clientes/importar', [CustomerController::class, 'import'])->name('crm.customers.import');
        Route::get('/crm', [CustomerController::class, 'index'])->name('crm.index');
        Route::get('/crm/clientes/criar', [CustomerController::class, 'create'])->name('crm.customers.create');
        Route::post('/crm/customers', [CustomerController::class, 'store'])->name('crm.store');
        Route::get('/crm/clientes/{customer}', [CustomerController::class, 'show'])->name('crm.customers.show');
        Route::get('/crm/clientes/{customer}/editar', [CustomerController::class, 'edit'])->name('crm.customers.edit');
        Route::put('/crm/customers/{customer}', [CustomerController::class, 'update'])->name('crm.update');
        Route::delete('/crm/customers/{customer}', [CustomerController::class, 'destroy'])->name('crm.destroy');
        Route::post('/crm/customers/{customer}/addresses', [CustomerAddressController::class, 'store'])->name('crm.addresses.store');
        Route::put('/crm/customers/{customer}/addresses/{address}', [CustomerAddressController::class, 'update'])->name('crm.addresses.update');
        Route::delete('/crm/customers/{customer}/addresses/{address}', [CustomerAddressController::class, 'destroy'])->name('crm.addresses.destroy');
        Route::patch('/crm/customers/{customer}/addresses/{address}/primary', [CustomerAddressController::class, 'setPrimary'])->name('crm.addresses.primary');

        Route::get('/crm/recuperacao', [CustomerRecoveryController::class, 'index'])->name('crm.recovery.index');
        Route::post('/crm/recuperacao/enviar', [CustomerRecoveryController::class, 'send'])->name('crm.recovery.send');
    });

    Route::middleware('permission:coupons')->group(function () {
        Route::get('/cupons', [CouponController::class, 'index'])->name('coupons.index');
        Route::get('/cupons/criar', [CouponController::class, 'create'])->name('coupons.create');
        Route::post('/cupons', [CouponController::class, 'store'])->name('coupons.store');
        Route::get('/cupons/{coupon}/editar', [CouponController::class, 'edit'])->name('coupons.edit');
        Route::put('/cupons/{coupon}', [CouponController::class, 'update'])->name('coupons.update');
        Route::patch('/cupons/{coupon}/toggle', [CouponController::class, 'toggle'])->name('coupons.toggle');
        Route::delete('/cupons/{coupon}', [CouponController::class, 'destroy'])->name('coupons.destroy');
    });

    Route::post('/cupons/validar', [CouponController::class, 'validateCode'])->name('coupons.validate');

    Route::middleware('permission:whatsapp')->group(function () {
        Route::get('/whatsapp', [WhatsAppController::class, 'index'])->name('whatsapp.index');
        Route::get('/whatsapp/status', [WhatsAppController::class, 'status'])->name('whatsapp.status');
        Route::post('/whatsapp/refresh-qr', [WhatsAppController::class, 'refreshQr'])->name('whatsapp.refresh-qr');
        Route::post('/whatsapp/disconnect', [WhatsAppController::class, 'disconnect'])->name('whatsapp.disconnect');
        Route::get('/whatsapp/bot', [WhatsAppController::class, 'bot'])->name('whatsapp.bot');
        Route::post('/whatsapp/bot', [WhatsAppController::class, 'updateBot'])->name('whatsapp.bot.update');
    });

    Route::get('/configuracoes', [StoreSettingsController::class, 'index'])->middleware('permission:settings.store')->name('settings.store');
    Route::post('/configuracoes', [StoreSettingsController::class, 'update'])->middleware('permission:settings.store')->name('settings.store.update');
    Route::get('/configuracoes/cardapio-digital', fn () => redirect()->route('digital-menu.settings'))->middleware('permission:digital_menu.settings')->name('settings.digital-menu');
    Route::post('/configuracoes/cardapio-digital', [DigitalMenuSettingsController::class, 'update'])->middleware('permission:digital_menu.settings')->name('settings.digital-menu.update');
    Route::get('/cardapio-digital/configuracoes', [DigitalMenuSettingsController::class, 'index'])->middleware('permission:digital_menu.settings')->name('digital-menu.settings');
    Route::post('/cardapio-digital/configuracoes', [DigitalMenuSettingsController::class, 'update'])->middleware('permission:digital_menu.settings')->name('digital-menu.settings.update');
    Route::middleware('permission:digital_menu.banners')->prefix('/cardapio-digital/banners')->name('digital-menu.banners.')->group(function () {
        Route::get('/', [DigitalMenuBannerController::class, 'index'])->name('index');
        Route::get('/criar', [DigitalMenuBannerController::class, 'create'])->name('create');
        Route::get('/enviar', [DigitalMenuBannerController::class, 'uploadPage'])->name('upload');
        Route::post('/', [DigitalMenuBannerController::class, 'store'])->name('store');
        Route::patch('/ordem', [DigitalMenuBannerController::class, 'reorder'])->name('reorder');
        Route::get('/{banner}/editar', [DigitalMenuBannerController::class, 'edit'])->whereNumber('banner')->name('edit');
        Route::put('/{banner}', [DigitalMenuBannerController::class, 'update'])->whereNumber('banner')->name('update');
        Route::delete('/{banner}', [DigitalMenuBannerController::class, 'destroy'])->whereNumber('banner')->name('destroy');
    });
    Route::get('/configuracoes/impressoras', [PrinterSettingsController::class, 'index'])->middleware('permission:settings.store')->name('settings.printers');
    Route::post('/configuracoes/impressoras', [PrinterSettingsController::class, 'update'])->middleware('permission:settings.store')->name('settings.printers.update');
    Route::get('/configuracoes/impressoras/certificado', [PrinterSettingsController::class, 'certificate'])->middleware('permission:settings.store')->name('settings.printers.certificate');
    Route::get('/configuracoes/impressoras/assinar', [PrinterSettingsController::class, 'sign'])->middleware('permission:settings.store')->name('settings.printers.sign');

    Route::middleware('permission:settings.users')->group(function () {
        Route::get('/configuracoes/usuarios', [UserManagementController::class, 'index'])->name('settings.users');
        Route::post('/configuracoes/usuarios', [UserManagementController::class, 'storeUser'])->name('settings.users.store');
        Route::put('/configuracoes/usuarios/{user}', [UserManagementController::class, 'updateUser'])->name('settings.users.update');
        Route::delete('/configuracoes/usuarios/{user}', [UserManagementController::class, 'destroyUser'])->name('settings.users.destroy');
        Route::get('/configuracoes/funcoes/criar', [UserManagementController::class, 'createRole'])->name('settings.roles.create');
        Route::get('/configuracoes/funcoes/{role}/editar', [UserManagementController::class, 'editRole'])->name('settings.roles.edit');
        Route::post('/configuracoes/funcoes', [UserManagementController::class, 'storeRole'])->name('settings.roles.store');
        Route::put('/configuracoes/funcoes/{role}', [UserManagementController::class, 'updateRole'])->name('settings.roles.update');
        Route::delete('/configuracoes/funcoes/{role}', [UserManagementController::class, 'destroyRole'])->name('settings.roles.destroy');
    });

    Route::middleware('permission:settings.plans')->group(function () {
        Route::get('/configuracoes/planos', [PlanController::class, 'index'])->name('settings.plans');
        Route::post('/configuracoes/planos/selecionar', [PlanController::class, 'selectPlan'])->name('settings.plans.select');
    });

    Route::middleware('permission:settings.payments')->group(function () {
        Route::get('/configuracoes/pagamentos', [StoreSettingsController::class, 'paymentMethods'])->name('settings.payments');
        Route::post('/configuracoes/pagamentos', [StoreSettingsController::class, 'updatePaymentMethods'])->name('settings.payment-methods.update');
        Route::get('/configuracoes/pagamentos/terminais', [MercadoPagoPointController::class, 'terminals'])->name('settings.payment-terminals');
    });

    Route::get('/mercadopago/point/{transaction}/status', [MercadoPagoPointController::class, 'status'])->name('mercadopago.point.status');
    Route::post('/mercadopago/point/{transaction}/cancel', [MercadoPagoPointController::class, 'cancel'])->name('mercadopago.point.cancel');
});

// NFC-e / Fiscal
Route::post('/whatsapp/webhook', [WhatsAppController::class, 'webhook'])
    ->withoutMiddleware([ValidateCsrfToken::class])
    ->name('whatsapp.webhook');
Route::middleware('auth')->group(function () {
    Route::get('/configuracoes/fiscal', [NfeController::class, 'configuracao'])->middleware('permission:nfe')->name('settings.fiscal');
    Route::post('/configuracoes/fiscal', [NfeController::class, 'salvarConfiguracao'])->middleware('permission:nfe')->name('settings.fiscal.update');
    Route::post('/pdv/orders/{order}/nfe/emitir', [NfeController::class, 'emitir'])->middleware('permission:nfe')->name('pos.nfe.emitir');
    Route::get('/pdv/orders/{order}/nfe', [NfeController::class, 'documentos'])->middleware('permission:nfe')->name('pos.nfe.documentos');
    Route::get('/nfe', [NfeController::class, 'arquivo'])->middleware('permission:nfe')->name('nfe.index');
    Route::get('/nfe/{nfe}/pdf', [NfeController::class, 'baixarPdf'])->middleware('permission:nfe')->name('nfe.pdf');
    Route::get('/nfe/{nfe}/xml', [NfeController::class, 'baixarXml'])->middleware('permission:nfe')->name('nfe.xml');

    // Compatibilidade do endpoint legado; novas cobranças são processadas pelo Mercado Pago.
    Route::post('/asaas/pix', [AsaasPaymentController::class, 'createPixCharge'])->name('asaas.pix.create');
    Route::get('/asaas/pix/{transaction}/status', [AsaasPaymentController::class, 'status'])->name('asaas.pix.status');

    // Mercado Pago OAuth 2.0
    Route::get('/mercadopago/connect', [MercadoPagoOAuthController::class, 'connect'])->middleware('permission:settings.payments')->name('mercadopago.connect');
    Route::get('/mercadopago/callback', [MercadoPagoOAuthController::class, 'callback'])->middleware('permission:settings.payments')->name('mercadopago.callback');
});

// Webhooks públicos (sem CSRF e sem sessão)
Route::post('/asaas/webhook', [AsaasWebhookController::class, 'handle'])
    ->withoutMiddleware([ValidateCsrfToken::class])
    ->name('asaas.webhook');
Route::post('/api/webhook/asaas', [AsaasWebhookController::class, 'handle'])
    ->withoutMiddleware([ValidateCsrfToken::class])
    ->name('asaas.webhook.api');
Route::post('/mercadopago/webhook', [MercadoPagoWebhookController::class, 'handle'])
    ->withoutMiddleware([ValidateCsrfToken::class])
    ->name('mercadopago.webhook');
Route::middleware('auth')->group(function () {
    Route::get('/api/qz/certificate', [PrinterSettingsController::class, 'certificate'])->name('api.qz.certificate');
    Route::post('/api/qz/sign', [PrinterSettingsController::class, 'sign'])->name('api.qz.sign');
    Route::get('/relatorios/{type}', [ReportController::class, 'index'])->middleware('permission:dashboard')->name('reports.index');
    Route::get('/relatorios/{type}/exportar.csv', [ReportController::class, 'export'])->middleware('permission:dashboard')->name('reports.export');
});
