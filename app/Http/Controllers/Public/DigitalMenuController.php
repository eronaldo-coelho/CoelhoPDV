<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Customer;
use App\Models\CustomerAddress;
use App\Models\PaymentTransaction;
use App\Models\Product;
use App\Models\Store;
use App\Models\StorePaymentConfig;
use App\Services\CouponService;
use App\Services\DeliveryFreightService;
use App\Services\DigitalMenuResolver;
use App\Services\OrderService;
use App\Services\Payments\PaymentOrchestrator;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class DigitalMenuController extends Controller
{
    public function show(Request $request, ?string $slug = null): Response
    {
        $store = $this->resolveStoreOrFail($request, $slug);

        $publicStore = [
            'id' => $store->id,
            'display_name' => $store->display_name,
            'phone' => $store->phone,
            'address' => $store->address,
            'logo_url' => $store->logo_url,
            'digital_menu_slug' => $store->digital_menu_slug,
            'digital_menu_theme' => $store->digital_menu_theme ?: 'modern',
            'digital_menu_primary_color' => $store->digital_menu_primary_color ?: '#2563eb',
            'digital_menu_secondary_color' => $store->digital_menu_secondary_color ?: '#0f172a',
            'digital_menu_background_color' => $store->digital_menu_background_color,
            'digital_menu_description' => $store->digital_menu_description,
            'digital_menu_banner_url' => $store->digital_menu_banner_url,
            'enforce_opening_hours' => (bool) $store->enforce_opening_hours,
            'opening_hours' => $store->opening_hours,
            'delivery_neighborhood_fees' => $store->delivery_neighborhood_fees ?? [],
            'digital_menu_cash_enabled' => (bool) $store->digital_menu_cash_enabled,
            'digital_menu_show_delivery_time' => (bool) $store->digital_menu_show_delivery_time,
            'digital_menu_preparation_minutes' => (int) $store->digital_menu_preparation_minutes,
            'digital_menu_delivery_minutes_per_km' => (int) $store->digital_menu_delivery_minutes_per_km,
        ];

        $banners = $store->digitalMenuBanners()
            ->where('is_active', true)
            ->where(fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($query) => $query->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->get([
                'id', 'title', 'image_path', 'sort_order', 'action_type', 'target_product_id',
                'target_category_id', 'target_url', 'whatsapp_number', 'phone_number',
                'action_label', 'whatsapp_message', 'display_device', 'design_config',
            ])
            ->map(fn ($banner): array => [
                'id' => $banner->id,
                'title' => $banner->title,
                'image_url' => $banner->image_url,
                'sort_order' => $banner->sort_order,
                'action_type' => $banner->action_type,
                'target_product_id' => $banner->target_product_id,
                'target_category_id' => $banner->target_category_id,
                'target_url' => $banner->target_url,
                'whatsapp_number' => $banner->whatsapp_number,
                'phone_number' => $banner->phone_number,
                'action_label' => $banner->action_label,
                'whatsapp_message' => $banner->whatsapp_message,
                'display_device' => $banner->display_device,
                'design_config' => $banner->design_config,
            ])
            ->values();

        if (! $store->digital_menu_enabled) {
            return Inertia::render('DigitalMenu/Disabled', [
                'store' => $publicStore,
            ]);
        }

        $products = Product::withoutGlobalScope('store')
            ->where('store_id', $store->id)
            ->where('is_active', true)
            ->whereIn('channel', ['both', 'delivery_only'])
            ->with([
                'category' => fn ($q) => $q->withoutGlobalScope('store'),
                'images',
                'complementGroups' => fn ($q) => $q
                    ->withoutGlobalScope('store')
                    ->where('complement_groups.is_active', true)
                    ->with([
                        'complements' => fn ($c) => $c
                            ->withoutGlobalScope('store')
                            ->where('is_active', true)
                            ->with('images'),
                    ]),
            ])
            ->orderedByCategory()
            ->get()
            ->map(function (Product $p): array {
                $images = $p->images->map(fn ($image) => [
                    'id' => $image->id,
                    'image_url' => $image->image_url,
                    'sort_order' => $image->sort_order,
                ])->values();

                if ($p->image_path && ! $p->images->contains(fn ($image): bool => $image->image_path === $p->image_path)) {
                    $images->push([
                        'id' => 'legacy-'.$p->id,
                        'image_url' => $p->image_url,
                        'sort_order' => (int) ($images->max('sort_order') ?? -1) + 1,
                    ]);
                }

                return [
                    'id' => $p->id,
                    'category_id' => $p->category_id,
                    'category_name' => $p->category?->name ?? 'Outros',
                    'name' => $p->name,
                    'description' => $p->description,
                    'image_url' => $images->first()['image_url'] ?? $p->image_url,
                    'images' => $images,
                    'video_url' => $p->video_url,
                    'price' => (float) $p->price,
                    'promotional_price' => $p->promotional_price !== null ? (float) $p->promotional_price : null,
                    'stock_quantity' => (int) $p->stock_quantity,
                    'track_stock' => (bool) $p->track_stock,
                    'badge_color' => $p->badge_color,
                    'complement_groups' => $p->complementGroups->map(fn ($g) => [
                        'id' => $g->id,
                        'name' => $g->name,
                        'is_required' => (bool) ($g->pivot?->is_required ?? false),
                        'min_choices' => (int) ($g->pivot?->min_choices ?? 0),
                        'max_choices' => (int) ($g->pivot?->max_choices ?? 1),
                        'complements' => $g->complements->map(fn ($c) => [
                            'id' => $c->id,
                            'name' => $c->name,
                            'price' => (float) $c->price,
                            'image_url' => $c->image_url,
                            'images' => $c->images->map(fn ($image) => [
                                'id' => $image->id,
                                'image_url' => $image->image_url,
                                'sort_order' => $image->sort_order,
                            ])->values(),
                        ])->values(),
                    ])->values(),
                ];
            })
            ->values();

        $categoryIds = $products->pluck('category_id')->filter()->unique()->values();
        $categories = Category::withoutGlobalScope('store')
            ->where('store_id', $store->id)
            ->whereIn('id', $categoryIds)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->values();

        $activeProvider = StorePaymentConfig::where('store_id', $store->id)
            ->where('is_active', true)
            ->first();
        $paymentConfig = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->first();
        $pixEnabled = (bool) ($activeProvider?->pix_enabled ?? false);
        $autoCharge = (bool) ($paymentConfig?->is_active && $paymentConfig?->digital_menu_auto_charge);

        $paymentMethods = [
            'pix' => $pixEnabled,
            'debit' => (bool) ($paymentConfig?->debit_enabled ?? false),
            'credit' => (bool) ($paymentConfig?->credit_enabled ?? false),
            'cash' => (bool) ($paymentConfig?->cash_enabled ?? (bool) $store->digital_menu_cash_enabled),
            'auto_charge' => $autoCharge,
            'credit_min_amount' => (float) ($paymentConfig?->credit_min_amount ?? 5),
            'credit_max_installments' => (int) ($paymentConfig?->credit_max_installments ?? 1),
            'credit_interest_percent' => (float) ($paymentConfig?->credit_interest_percent ?? 0),
            'mp_public_key' => $autoCharge ? $paymentConfig->mp_public_key : null,
        ];

        return Inertia::render('DigitalMenu/Show', [
            'store' => $publicStore,
            'categories' => $categories,
            'products' => $products,
            'banners' => $banners,
            'apiBase' => $slug ? '/loja/'.$slug : '',
            'isOpenNow' => $store->isOpenNow(),
            'pixEnabled' => $pixEnabled,
            'paymentMethods' => $paymentMethods,
        ]);
    }

    public function calculateFreight(
        Request $request,
        DeliveryFreightService $freightService,
        ?string $slug = null
    ): JsonResponse {
        $store = $this->resolveEnabledStoreOrFail($request, $slug);

        $validated = $request->validate([
            'postal_code' => ['nullable', 'string', 'max:12'],
            'street' => ['nullable', 'string', 'max:255'],
            'number' => ['nullable', 'string', 'max:30'],
            'neighborhood' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:120'],
            'state' => ['required', 'string', 'max:4'],
        ]);

        $showDeliveryTime = (bool) $store->digital_menu_show_delivery_time;
        $freight = $freightService->calculate($store, $validated, $showDeliveryTime);

        if ($showDeliveryTime) {
            $distanceKm = $freight['distance_km'];
            $freight['estimated_delivery_minutes'] = $distanceKm !== null && ! $freight['out_of_range']
                ? (int) $store->digital_menu_preparation_minutes
                    + (int) ceil($distanceKm * (int) $store->digital_menu_delivery_minutes_per_km)
                : null;
        }

        return response()->json($freight);
    }

    public function validateCoupon(
        Request $request,
        CouponService $couponService,
        ?string $slug = null
    ): JsonResponse {
        $store = $this->resolveEnabledStoreOrFail($request, $slug);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:40'],
            'subtotal' => ['required', 'numeric', 'min:0'],
            'whatsapp' => ['nullable', 'string', 'max:30'],
        ]);

        $customerId = null;
        if (! empty($validated['whatsapp'])) {
            $customer = $this->findCustomerByPhone($store->id, $validated['whatsapp']);
            $customerId = $customer?->id;
        }

        $result = $couponService->validateAndCalculate(
            code: $validated['code'],
            subtotal: (float) $validated['subtotal'],
            channel: 'delivery',
            customerId: $customerId,
            storeId: $store->id,
        );

        return response()->json([
            'valid' => true,
            'code' => $result['coupon']->code,
            'discount' => $result['discount'],
            'discount_type' => $result['coupon']->discount_type,
            'discount_value' => $result['coupon']->discount_value,
        ]);
    }

    public function createPixOrder(
        Request $request,
        OrderService $orderService,
        PaymentOrchestrator $orchestrator,
        DeliveryFreightService $freightService,
        ?string $slug = null
    ): JsonResponse {
        $store = $this->resolveEnabledStoreOrFail($request, $slug);

        if ($store->enforce_opening_hours && ! $store->isOpenNow()) {
            return response()->json([
                'error' => 'A loja está fechada no momento. Não é possível finalizar pedidos agora.',
            ], 422);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'whatsapp' => ['required', 'string', 'min:10', 'max:25'],
            'cpf' => ['nullable', 'string', 'max:18'],
            'postal_code' => ['required', 'string', 'min:8', 'max:12'],
            'street' => ['required', 'string', 'max:255'],
            'number' => ['required', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:120'],
            'neighborhood' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:120'],
            'state' => ['required', 'string', 'size:2'],
            'reference' => ['nullable', 'string', 'max:255'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer'],
            'payment_method' => ['sometimes', 'in:pix,debito,credito,dinheiro'],
        ]);

        $paymentMethod = $validated['payment_method'] ?? 'pix';
        $this->ensureMenuPaymentMethodAvailable($store, $paymentMethod);

        $phoneDigits = preg_replace('/\D/', '', $validated['whatsapp']);
        if (strlen($phoneDigits) < 10) {
            throw ValidationException::withMessages([
                'whatsapp' => 'Informe um número de WhatsApp válido com DDD.',
            ]);
        }

        $freight = $freightService->calculate($store, $validated);
        if ($freight['out_of_range']) {
            return response()->json([
                'error' => $freight['source_label'],
            ], 422);
        }

        $cleanCpf = ! empty($validated['cpf']) ? preg_replace('/\D/', '', $validated['cpf']) : null;
        if ($cleanCpf !== null && $cleanCpf !== '' && strlen($cleanCpf) !== 11 && strlen($cleanCpf) !== 14) {
            throw ValidationException::withMessages([
                'cpf' => 'Informe um CPF válido (11 dígitos).',
            ]);
        }

        $firstName = trim($validated['first_name']);
        $lastName = trim($validated['last_name']);
        $fullName = trim("{$firstName} {$lastName}");
        $formattedPhone = $this->formatPhone($phoneDigits);
        $formattedCep = $this->formatCep(preg_replace('/\D/', '', $validated['postal_code']));

        [$customer, $address] = DB::transaction(function () use (
            $store,
            $firstName,
            $lastName,
            $fullName,
            $formattedPhone,
            $cleanCpf,
            $formattedCep,
            $validated,
            $freight
        ): array {
            $customer = $this->findCustomerByPhone($store->id, $formattedPhone);

            $streetSummary = trim($validated['street'].', '.$validated['number']);
            if (! empty($validated['complement'])) {
                $streetSummary .= ' ('.trim($validated['complement']).')';
            }

            if ($customer) {
                $updateData = [
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'name' => $fullName,
                    'phone' => $formattedPhone,
                    'address' => $streetSummary,
                    'neighborhood' => trim($validated['neighborhood']),
                    'city' => trim($validated['city']),
                    'is_active' => true,
                ];
                if ($cleanCpf && empty($customer->document)) {
                    $updateData['document'] = $cleanCpf;
                }
                $customer->update($updateData);
            } else {
                $customer = Customer::withoutGlobalScope('store')->create([
                    'store_id' => $store->id,
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'name' => $fullName,
                    'phone' => $formattedPhone,
                    'document' => $cleanCpf ?: null,
                    'address' => $streetSummary,
                    'neighborhood' => trim($validated['neighborhood']),
                    'city' => trim($validated['city']),
                    'customer_source' => 'Cardápio Digital',
                    'preferred_channel' => 'delivery',
                    'preferred_payment_method' => 'pix',
                    'segment' => 'novo',
                    'is_active' => true,
                ]);
            }

            CustomerAddress::where('customer_id', $customer->id)->update(['is_primary' => false]);

            $address = CustomerAddress::create([
                'customer_id' => $customer->id,
                'label' => 'Principal',
                'postal_code' => $formattedCep,
                'state' => strtoupper(trim($validated['state'])),
                'city' => trim($validated['city']),
                'neighborhood' => trim($validated['neighborhood']),
                'street' => trim($validated['street']),
                'number' => trim($validated['number']),
                'complement' => ! empty($validated['complement']) ? trim($validated['complement']) : null,
                'reference' => ! empty($validated['reference']) ? trim($validated['reference']) : null,
                'latitude' => $freight['latitude'],
                'longitude' => $freight['longitude'],
                'recipient_name' => $fullName,
                'is_primary' => true,
            ]);

            return [$customer, $address];
        });

        $order = $orderService->createOrder([
            'store_id' => $store->id,
            'channel' => 'delivery',
            'customer_id' => $customer->id,
            'customer_address_id' => $address->id,
            'payment_method' => 'pix',
            'delivery_fee' => $freight['fee'],
            'coupon_code' => $validated['coupon_code'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'items' => $validated['items'],
            'amount_paid' => 0,
        ]);

        if ($paymentMethod !== 'pix') {
            $order->update(['payment_method' => $paymentMethod, 'status' => 'pending', 'amount_paid' => 0]);

            if (in_array($paymentMethod, ['debito', 'credito'], true)) {
                $paymentConfig = StorePaymentConfig::where('store_id', $store->id)
                    ->where('provider', 'mercadopago')
                    ->first();

                if ($paymentConfig?->digital_menu_auto_charge) {
                    $order->items()->delete();
                    $order->delete();

                    return response()->json([
                        'error' => 'Use o formulário seguro do Mercado Pago para pagar com cartão.',
                    ], 422);
                }
            }

            $paymentLabels = [
                'dinheiro' => 'dinheiro',
                'debito' => 'cartão de débito',
                'credito' => 'cartão de crédito',
            ];

            return response()->json([
                'order_id' => $order->id,
                'order_code' => $order->code,
                'payment_method' => $paymentMethod,
                'status' => 'AWAITING_DELIVERY_PAYMENT',
                'total' => (float) $order->total,
                'message' => 'Pedido confirmado. O pagamento será realizado na entrega em '.$paymentLabels[$paymentMethod].'.',
            ]);
        }

        $order->update(['status' => 'pending', 'amount_paid' => 0]);

        try {
            $transaction = $orchestrator->createPixTransaction($order, $store, 'delivery', [
                'name' => $customer->name,
                'cpfCnpj' => $customer->document,
                'mobilePhone' => $customer->phone,
            ]);
        } catch (\RuntimeException $e) {
            $order->items()->delete();
            $order->delete();
            $msg = $e->getMessage();
            if (str_contains(mb_strtolower($msg), 'cpf') || str_contains(mb_strtolower($msg), 'cnpj')) {
                return response()->json([
                    'requires_customer_cpf' => true,
                    'error' => 'Para gerar o Pix nesta loja, informe também o seu CPF.',
                ], 422);
            }

            return response()->json([
                'error' => $msg,
            ], 422);
        }

        return response()->json([
            'transaction_id' => $transaction->id,
            'order_id' => $order->id,
            'order_code' => $order->code,
            'payment_method' => 'pix',
            'provider' => $transaction->provider,
            'amount' => (float) $transaction->amount,
            'subtotal' => (float) $order->subtotal,
            'discount' => (float) $order->discount,
            'delivery_fee' => (float) $order->delivery_fee,
            'total' => (float) $order->total,
            'status' => $transaction->status,
            'qr_code_base64' => $transaction->pix_qr_code_base64,
            'copy_paste' => $transaction->pix_copy_paste,
        ]);
    }

    public function createCardOrder(
        Request $request,
        OrderService $orderService,
        DeliveryFreightService $freightService,
        ?string $slug = null
    ): JsonResponse {
        $store = $this->resolveEnabledStoreOrFail($request, $slug);

        if ($store->enforce_opening_hours && ! $store->isOpenNow()) {
            return response()->json([
                'error' => 'A loja está fechada no momento. Não é possível finalizar pedidos agora.',
            ], 422);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'whatsapp' => ['required', 'string', 'min:10', 'max:25'],
            'cpf' => ['nullable', 'string', 'max:18'],
            'postal_code' => ['required', 'string', 'min:8', 'max:12'],
            'street' => ['required', 'string', 'max:255'],
            'number' => ['required', 'string', 'max:30'],
            'complement' => ['nullable', 'string', 'max:120'],
            'neighborhood' => ['required', 'string', 'max:120'],
            'city' => ['required', 'string', 'max:120'],
            'state' => ['required', 'string', 'size:2'],
            'reference' => ['nullable', 'string', 'max:255'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer'],
            'payment_method' => ['required', 'in:debito,credito'],
            'token' => ['required', 'string', 'max:255'],
            'payment_method_id' => ['required', 'string', 'max:80'],
            'issuer_id' => ['nullable', 'numeric'],
            'installments' => ['required', 'integer', 'min:1', 'max:24'],
            'payer.email' => ['required', 'email', 'max:255'],
            'payer.identification.type' => ['required', 'string', 'max:10'],
            'payer.identification.number' => ['required', 'string', 'max:20'],
        ]);

        $paymentMethod = $validated['payment_method'];
        $paymentConfig = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->where('is_active', true)
            ->first();

        $methodEnabled = $paymentMethod === 'debito'
            ? (bool) $paymentConfig?->debit_enabled
            : (bool) $paymentConfig?->credit_enabled;

        if (! $paymentConfig || ! $methodEnabled || ! $paymentConfig->digital_menu_auto_charge || ! $paymentConfig->mp_public_key) {
            return response()->json(['error' => 'Pagamento automático com cartão não está habilitado para esta loja.'], 422);
        }

        if ($paymentMethod === 'debito' && $validated['installments'] !== 1) {
            throw ValidationException::withMessages(['installments' => 'Cartão de débito deve ser pago em uma parcela.']);
        }

        if ($validated['installments'] > (int) $paymentConfig->credit_max_installments) {
            throw ValidationException::withMessages(['installments' => 'O número de parcelas escolhido não é aceito por esta loja.']);
        }

        $phoneDigits = preg_replace('/\D/', '', $validated['whatsapp']);
        if (strlen($phoneDigits) < 10) {
            throw ValidationException::withMessages([
                'whatsapp' => 'Informe um número de WhatsApp válido com DDD.',
            ]);
        }

        $freight = $freightService->calculate($store, $validated);
        if ($freight['out_of_range']) {
            return response()->json([
                'error' => $freight['source_label'],
            ], 422);
        }

        $cleanCpf = ! empty($validated['cpf']) ? preg_replace('/\D/', '', $validated['cpf']) : null;
        if ($cleanCpf !== null && $cleanCpf !== '' && strlen($cleanCpf) !== 11 && strlen($cleanCpf) !== 14) {
            throw ValidationException::withMessages([
                'cpf' => 'Informe um CPF válido (11 dígitos).',
            ]);
        }

        $firstName = trim($validated['first_name']);
        $lastName = trim($validated['last_name']);
        $fullName = trim("{$firstName} {$lastName}");
        $formattedPhone = $this->formatPhone($phoneDigits);
        $formattedCep = $this->formatCep(preg_replace('/\D/', '', $validated['postal_code']));

        [$customer, $address] = DB::transaction(function () use (
            $store,
            $firstName,
            $lastName,
            $fullName,
            $formattedPhone,
            $cleanCpf,
            $formattedCep,
            $validated,
            $freight
        ): array {
            $customer = $this->findCustomerByPhone($store->id, $formattedPhone);

            $streetSummary = trim($validated['street'].', '.$validated['number']);
            if (! empty($validated['complement'])) {
                $streetSummary .= ' ('.trim($validated['complement']).')';
            }

            if ($customer) {
                $updateData = [
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'name' => $fullName,
                    'phone' => $formattedPhone,
                    'address' => $streetSummary,
                    'neighborhood' => trim($validated['neighborhood']),
                    'city' => trim($validated['city']),
                    'is_active' => true,
                ];
                if ($cleanCpf && empty($customer->document)) {
                    $updateData['document'] = $cleanCpf;
                }
                $customer->update($updateData);
            } else {
                $customer = Customer::withoutGlobalScope('store')->create([
                    'store_id' => $store->id,
                    'first_name' => $firstName,
                    'last_name' => $lastName,
                    'name' => $fullName,
                    'phone' => $formattedPhone,
                    'document' => $cleanCpf ?: null,
                    'address' => $streetSummary,
                    'neighborhood' => trim($validated['neighborhood']),
                    'city' => trim($validated['city']),
                    'customer_source' => 'Cardápio Digital',
                    'preferred_channel' => 'delivery',
                    'preferred_payment_method' => 'pix',
                    'segment' => 'novo',
                    'is_active' => true,
                ]);
            }

            CustomerAddress::where('customer_id', $customer->id)->update(['is_primary' => false]);

            $address = CustomerAddress::create([
                'customer_id' => $customer->id,
                'label' => 'Principal',
                'postal_code' => $formattedCep,
                'state' => strtoupper(trim($validated['state'])),
                'city' => trim($validated['city']),
                'neighborhood' => trim($validated['neighborhood']),
                'street' => trim($validated['street']),
                'number' => trim($validated['number']),
                'complement' => ! empty($validated['complement']) ? trim($validated['complement']) : null,
                'reference' => ! empty($validated['reference']) ? trim($validated['reference']) : null,
                'latitude' => $freight['latitude'],
                'longitude' => $freight['longitude'],
                'recipient_name' => $fullName,
                'is_primary' => true,
            ]);

            return [$customer, $address];
        });

        $order = $orderService->createOrder([
            'store_id' => $store->id,
            'channel' => 'delivery',
            'customer_id' => $customer->id,
            'customer_address_id' => $address->id,
            'payment_method' => $paymentMethod,
            'delivery_fee' => $freight['fee'],
            'coupon_code' => $validated['coupon_code'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'items' => $validated['items'],
            'amount_paid' => 0,
        ]);

        $order->update(['status' => 'pending', 'amount_paid' => 0]);

        $installments = (int) $validated['installments'];
        $interestPercent = $paymentMethod === 'credito'
            ? (float) $paymentConfig->credit_interest_percent
            : 0.0;
        $chargeAmount = round((float) $order->total * (1 + ($interestPercent * max(0, $installments - 1) / 100)), 2);
        $idempotencyKey = (string) Str::uuid();
        $transaction = PaymentTransaction::create([
            'store_id' => $store->id,
            'order_id' => $order->id,
            'channel' => 'delivery',
            'provider' => 'mercadopago',
            'billing_type' => $paymentMethod === 'credito' ? 'CREDIT_CARD' : 'DEBIT_CARD',
            'amount' => $chargeAmount,
            'status' => 'PENDING',
            'metadata' => [
                'installments' => $installments,
                'interest_percent_per_installment' => $interestPercent,
                'order_total' => (float) $order->total,
                'idempotency_key' => $idempotencyKey,
            ],
        ]);

        if ($chargeAmount < (float) $paymentConfig->credit_min_amount) {
            $transaction->update(['status' => 'FAILED']);
            $orderService->cancelUnpaidOrderAndRestoreStock($order);

            return response()->json([
                'error' => 'O valor mínimo para pagamento com cartão nesta loja é '.number_format((float) $paymentConfig->credit_min_amount, 2, ',', '.').'.',
            ], 422);
        }

        try {
            $response = Http::withToken((string) $paymentConfig->mp_access_token)
                ->withHeaders(['X-Idempotency-Key' => $idempotencyKey])
                ->connectTimeout(3)
                ->timeout(20)
                ->post('https://api.mercadopago.com/v1/payments', [
                    'transaction_amount' => $chargeAmount,
                    'token' => $validated['token'],
                    'description' => "Pedido {$order->code} - CoelhoPDV",
                    'installments' => $installments,
                    'payment_method_id' => $validated['payment_method_id'],
                    'issuer_id' => $validated['issuer_id'] ?? null,
                    'external_reference' => (string) $order->id,
                    'payer' => [
                        'email' => $validated['payer']['email'],
                        'identification' => $validated['payer']['identification'],
                    ],
                ]);
        } catch (ConnectionException) {
            $transaction->update(['status' => 'FAILED']);
            $orderService->cancelUnpaidOrderAndRestoreStock($order);

            return response()->json(['error' => 'Não foi possível confirmar a cobrança com o Mercado Pago. Verifique sua conexão e tente novamente.'], 503);
        }

        if (! $response->successful()) {
            $transaction->update(['status' => 'FAILED']);
            $orderService->cancelUnpaidOrderAndRestoreStock($order);

            return response()->json(['error' => 'Não foi possível processar o cartão. Confira os dados ou tente outra forma de pagamento.'], 422);
        }

        $data = $response->json();
        $status = match ($data['status'] ?? '') {
            'approved' => 'PAID',
            'rejected' => 'REJECTED',
            default => 'PENDING',
        };
        $order->update([
            'status' => 'pending',
            'amount_paid' => $status === 'PAID' ? $chargeAmount : 0,
        ]);
        $transaction->update([
            'external_payment_id' => isset($data['id']) ? (string) $data['id'] : null,
            'status' => $status,
            'paid_at' => $status === 'PAID' ? now() : null,
        ]);

        if ($status === 'REJECTED') {
            $orderService->cancelUnpaidOrderAndRestoreStock($order);

            return response()->json([
                'error' => 'O Mercado Pago não aprovou esse cartão. Tente novamente ou escolha outra forma de pagamento.',
            ], 422);
        }

        return response()->json([
            'transaction_id' => $transaction->id,
            'order_id' => $order->id,
            'order_code' => $order->code,
            'payment_method' => $paymentMethod,
            'status' => $status,
            'total' => $chargeAmount,
        ]);
    }

    private function ensureMenuPaymentMethodAvailable(Store $store, string $paymentMethod): void
    {
        $settings = StorePaymentConfig::where('store_id', $store->id)
            ->where('provider', 'mercadopago')
            ->first();

        $activeProvider = StorePaymentConfig::where('store_id', $store->id)
            ->where('is_active', true)
            ->first();

        $available = match ($paymentMethod) {
            'pix' => (bool) ($activeProvider?->pix_enabled ?? false),
            'debito' => (bool) $settings?->debit_enabled,
            'credito' => (bool) $settings?->credit_enabled,
            'dinheiro' => (bool) ($settings?->cash_enabled ?? $store->digital_menu_cash_enabled),
            default => false,
        };

        if (! $available) {
            throw ValidationException::withMessages([
                'payment_method' => 'Esta forma de pagamento não está disponível nesta loja.',
            ]);
        }
    }

    public function pixStatus(Request $request): JsonResponse
    {
        $slug = $request->route('slug');
        $transactionId = (int) $request->route('transaction');
        $store = $this->resolveStoreOrFail($request, is_string($slug) ? $slug : null);

        $transaction = PaymentTransaction::withoutGlobalScope('store')
            ->where('store_id', $store->id)
            ->findOrFail($transactionId);

        $order = $transaction->order_id
            ? $store->orders()->withoutGlobalScope('store')->find($transaction->order_id)
            : null;

        return response()->json([
            'transaction_id' => $transaction->id,
            'order_id' => $transaction->order_id,
            'order_code' => $order?->code,
            'status' => $transaction->status,
            'paid_at' => $transaction->paid_at?->toIso8601String(),
        ]);
    }

    private function resolveStoreOrFail(Request $request, ?string $slug): Store
    {
        $store = DigitalMenuResolver::resolveFromRequest($request, $slug);
        if (! $store) {
            abort(404);
        }

        return $store;
    }

    private function resolveEnabledStoreOrFail(Request $request, ?string $slug): Store
    {
        $store = $this->resolveStoreOrFail($request, $slug);
        if (! $store->digital_menu_enabled) {
            abort(404, 'Cardápio digital desativado.');
        }

        return $store;
    }

    private function findCustomerByPhone(int $storeId, string $phone): ?Customer
    {
        $digits = preg_replace('/\D/', '', $phone);
        if ($digits === '') {
            return null;
        }

        return Customer::withoutGlobalScope('store')
            ->where('store_id', $storeId)
            ->get(['id', 'store_id', 'phone', 'document', 'first_name', 'last_name', 'name'])
            ->first(function (Customer $c) use ($digits): bool {
                $existingDigits = preg_replace('/\D/', '', (string) $c->phone);

                return $existingDigits !== '' && $existingDigits === $digits;
            });
    }

    private function formatPhone(string $digits): string
    {
        $digits = substr($digits, 0, 11);
        if (strlen($digits) === 11) {
            return sprintf('(%s) %s-%s', substr($digits, 0, 2), substr($digits, 2, 5), substr($digits, 7, 4));
        }
        if (strlen($digits) === 10) {
            return sprintf('(%s) %s-%s', substr($digits, 0, 2), substr($digits, 2, 4), substr($digits, 6, 4));
        }

        return $digits;
    }

    private function formatCep(string $digits): string
    {
        $digits = substr($digits, 0, 8);
        if (strlen($digits) === 8) {
            return substr($digits, 0, 5).'-'.substr($digits, 5, 3);
        }

        return $digits;
    }
}
