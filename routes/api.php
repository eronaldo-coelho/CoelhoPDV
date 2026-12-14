<?php

use App\Http\Controllers\Api\AuthApiController;
use App\Http\Controllers\Api\CashRegisterApiController;
use App\Http\Controllers\Api\CategoryApiController;
use App\Http\Controllers\Api\ComplementApiController;
use App\Http\Controllers\Api\CouponApiController;
use App\Http\Controllers\Api\CustomerApiController;
use App\Http\Controllers\Api\DashboardApiController;
use App\Http\Controllers\Api\DeliveryApiController;
use App\Http\Controllers\Api\InventoryApiController;
use App\Http\Controllers\Api\KitchenApiController;
use App\Http\Controllers\Api\ProductApiController;
use App\Http\Controllers\Api\ProductImageController;
use App\Http\Controllers\Api\SaleApiController;
use App\Http\Controllers\Api\TableApiController;
use App\Http\Controllers\Api\WaiterApiController;
use App\Http\Controllers\Internal\MenuImportWorkerController;
use App\Http\Controllers\Payments\AsaasPaymentController;
use App\Http\Controllers\Pos\OrderPdfController;
use App\Http\Middleware\AuthenticateMenuImportWorker;
use App\Http\Middleware\CheckPermission;
use Illuminate\Support\Facades\Route;

// Autenticação (pública)
Route::post('/login', [AuthApiController::class, 'login'])->middleware('throttle:10,1')->name('api.login');

Route::middleware(AuthenticateMenuImportWorker::class)->prefix('internal/menu-import')->group(function () {
    Route::get('/claim', [MenuImportWorkerController::class, 'claim']);
    Route::patch('/{menuImportJob}/progress', [MenuImportWorkerController::class, 'progress']);
    Route::post('/{menuImportJob}/assets', [MenuImportWorkerController::class, 'storeAsset']);
    Route::post('/{menuImportJob}/complete', [MenuImportWorkerController::class, 'complete']);
});

// Rotas protegidas por token Sanctum (vínculo usuário ↔ loja)
Route::middleware(['auth:sanctum', 'store.active', 'platform.impersonation.audit'])->group(function () {
    Route::post('/logout', [AuthApiController::class, 'logout'])->name('api.logout');
    Route::post('/pix', [AsaasPaymentController::class, 'createPixCharge'])
        ->middleware(CheckPermission::class.':pdv')
        ->name('api.pix.create');
    Route::get('/pix/{transaction}/status', [AsaasPaymentController::class, 'status'])
        ->middleware(CheckPermission::class.':pdv')
        ->name('api.pix.status');
    Route::get('/vendas/{order}/comprovante', [OrderPdfController::class, 'show'])->middleware(CheckPermission::class.':pdv')->name('vendas.receipt');
    Route::get('/user', [AuthApiController::class, 'user'])->name('api.user');
    Route::get('/dashboard', [DashboardApiController::class, 'index'])->middleware(CheckPermission::class.':dashboard')->name('api.dashboard');

    Route::middleware(CheckPermission::class.':pdv')->prefix('vendas')->name('vendas.')->group(function () {
        Route::get('/', [SaleApiController::class, 'index'])->name('index');
        Route::post('/', [SaleApiController::class, 'store'])->name('store');
    });

    Route::middleware(CheckPermission::class.':delivery')->prefix('delivery')->name('api.delivery.')->group(function () {
        Route::get('/pedidos', [DeliveryApiController::class, 'index'])->name('index');
        Route::post('/pedidos', [DeliveryApiController::class, 'store'])->name('store');
    });
    Route::patch('/delivery/pedidos/{order}/status', [DeliveryApiController::class, 'updateStatus'])
        ->middleware(CheckPermission::class.':delivery|delivery.drivers')
        ->name('api.delivery.status');

    Route::middleware(CheckPermission::class.':salao')->prefix('mesas')->name('api.mesas.')->group(function () {
        Route::get('/', [TableApiController::class, 'index'])->name('index');
        Route::post('/', [TableApiController::class, 'storeTable'])->name('store');
        Route::put('/{id}', [TableApiController::class, 'updateTable'])->name('update');
        Route::delete('/{id}', [TableApiController::class, 'destroyTable'])->name('destroy');
        Route::post('/sessoes', [TableApiController::class, 'storeSession'])->name('sessions.store');
        Route::get('/sessoes/{id}', [TableApiController::class, 'showSession'])->name('sessions.show');
        Route::post('/sessoes/{id}/tickets', [TableApiController::class, 'submitTicket'])->name('sessions.tickets.store');
        Route::post('/sessoes/{id}/fechar', [TableApiController::class, 'closeSession'])->name('sessions.close');
    });

    Route::middleware(CheckPermission::class.':cozinha')->prefix('cozinha')->name('api.cozinha.')->group(function () {
        Route::get('/', [KitchenApiController::class, 'index'])->name('index');
        Route::patch('/tickets/{id}', [KitchenApiController::class, 'updateStatus'])->name('tickets.status');
    });

    Route::middleware(CheckPermission::class.':garcom')->prefix('garcom')->name('api.garcom.')->group(function () {
        Route::get('/pedidos', [WaiterApiController::class, 'index'])->name('tickets.index');
        Route::patch('/pedidos/{id}/entregar', [WaiterApiController::class, 'deliver'])->name('tickets.deliver');
        Route::post('/sessoes/{id}/pix', [WaiterApiController::class, 'createPixCharge'])->middleware('throttle:10,1')->name('sessions.pix');
        Route::get('/pix/{id}/status', [WaiterApiController::class, 'pixStatus'])->name('pix.status');
    });

    Route::post('/cupons/validar', [CouponApiController::class, 'validateCode'])
        ->middleware(CheckPermission::class.':coupons|pdv|delivery')
        ->name('api.cupons.validate');

    Route::middleware(CheckPermission::class.':customers')->prefix('clientes')->name('api.clientes.')->group(function () {
        Route::get('/', [CustomerApiController::class, 'index'])->name('index');
        Route::post('/', [CustomerApiController::class, 'store'])->name('store');
        Route::get('/{id}', [CustomerApiController::class, 'show'])->name('show');
        Route::put('/{id}', [CustomerApiController::class, 'update'])->name('update');
        Route::delete('/{id}', [CustomerApiController::class, 'destroy'])->name('destroy');
        Route::post('/{id}/enderecos', [CustomerApiController::class, 'storeAddress'])->name('addresses.store');
        Route::put('/{customerId}/enderecos/{addressId}', [CustomerApiController::class, 'updateAddress'])->name('addresses.update');
        Route::delete('/{customerId}/enderecos/{addressId}', [CustomerApiController::class, 'destroyAddress'])->name('addresses.destroy');
    });

    Route::middleware(CheckPermission::class.':caixa')->prefix('caixa')->name('api.caixa.')->group(function () {
        Route::get('/', [CashRegisterApiController::class, 'index'])->name('index');
        Route::post('/abrir', [CashRegisterApiController::class, 'open'])->name('open');
        Route::post('/movimento', [CashRegisterApiController::class, 'storeMovement'])->name('movement');
        Route::post('/fechar', [CashRegisterApiController::class, 'close'])->name('close');
    });

    Route::middleware(CheckPermission::class.':coupons')->prefix('cupons')->name('api.cupons.')->group(function () {
        Route::get('/', [CouponApiController::class, 'index'])->name('index');
        Route::post('/', [CouponApiController::class, 'store'])->name('store');
        Route::put('/{id}', [CouponApiController::class, 'update'])->name('update');
        Route::patch('/{id}/alternar', [CouponApiController::class, 'toggle'])->name('toggle');
        Route::delete('/{id}', [CouponApiController::class, 'destroy'])->name('destroy');
    });

    Route::middleware(CheckPermission::class.':inventory')->prefix('complementos')->name('api.complementos.')->group(function () {
        Route::get('/', [ComplementApiController::class, 'index'])->name('index');
        Route::post('/', [ComplementApiController::class, 'store'])->name('store');
        Route::put('/{id}', [ComplementApiController::class, 'update'])->name('update');
        Route::delete('/{id}', [ComplementApiController::class, 'destroy'])->name('destroy');
    });

    // Produtos / Estoque — leitura para quem vende/consulta; escrita exige "inventory"
    Route::middleware(CheckPermission::class.':inventory|pdv|delivery|salao|dashboard')->prefix('produtos')->name('produtos.')->group(function () {
        // Listagem paginada (5/10/20/50/100), busca e filtro por categoria
        Route::get('/', [ProductApiController::class, 'index'])->name('index');

        // Produtos de uma categoria (paginado)
        Route::get('/categoria/{category}', [ProductApiController::class, 'byCategory'])
            ->name('categoria')
            ->whereNumber('category');

        // Código de barras: consultar
        Route::get('/codigo-barras/{barcode}', [ProductApiController::class, 'showByBarcode'])->name('barcode');

        // Código de barras: adicionar (cria se não existir, senão atualiza)

        // Detalhe de um produto pelo ID
        Route::get('/{id}', [ProductApiController::class, 'show'])->name('show')->whereNumber('id');

        // Sincronização de baixa (pull)
        Route::get('/sync', [ProductApiController::class, 'pull'])->name('pull');
    });

    Route::middleware(CheckPermission::class.':inventory')->prefix('produtos')->name('produtos.')->group(function () {
        Route::post('/codigo-barras', [ProductApiController::class, 'addByBarcode'])->name('add-by-barcode');
        Route::post('/', [ProductApiController::class, 'store'])->name('store');
        Route::put('/{id}', [ProductApiController::class, 'update'])->name('update');
        Route::patch('/{id}', [ProductApiController::class, 'update'])->name('update.patch');
        Route::delete('/{id}', [ProductApiController::class, 'destroy'])->name('destroy');
        Route::patch('/{barcode}/estoque', [ProductApiController::class, 'updateStockByBarcode'])->name('estoque');
        Route::post('/sync', [ProductApiController::class, 'sync'])->name('sync');
        Route::post('/{id}/imagens', [ProductImageController::class, 'store'])->name('imagens.store')->whereNumber('id');
        Route::delete('/imagens/{image}', [ProductImageController::class, 'destroy'])->name('imagens.destroy');
        Route::patch('/imagens/{image}/principal', [ProductImageController::class, 'setPrimary'])->name('imagens.primary');
        Route::post('/{id}/estoque/movimento', [InventoryApiController::class, 'storeMovement'])->name('estoque.movimento');
    });

    // Consulta de categorias para catálogo e seletores do app.
    Route::middleware(CheckPermission::class.':inventory|pdv|delivery|salao|dashboard')->prefix('categorias')->name('categorias.')->group(function () {
        Route::get('/', [CategoryApiController::class, 'index'])->name('index');
        Route::get('/{id}', [CategoryApiController::class, 'show'])->name('show')->whereNumber('id');
    });

    Route::middleware(CheckPermission::class.':inventory')->prefix('categorias')->name('categorias.')->group(function () {
        Route::post('/', [CategoryApiController::class, 'create'])->name('store');
        Route::put('/{id}', [CategoryApiController::class, 'update'])->name('update')->whereNumber('id');
        Route::patch('/{id}', [CategoryApiController::class, 'update'])->name('update.patch')->whereNumber('id');
        Route::delete('/{id}', [CategoryApiController::class, 'destroy'])->name('destroy')->whereNumber('id');
    });
});
