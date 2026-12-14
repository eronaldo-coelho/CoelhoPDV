<?php

namespace App\Http\Controllers\Crm;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\CrmRecoveryLog;
use App\Models\Customer;
use App\Services\WhatsAppService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CustomerRecoveryController extends Controller
{
    private function resolveSessionKey(Request $request): string
    {
        $storeId = $request->user()?->store_id;
        abort_unless($storeId, 403);

        return WhatsAppService::sessionKeyForStore($storeId);
    }

    public function index(Request $request, WhatsAppService $whatsApp): Response
    {
        $store = $request->user()?->store;
        $sessionKey = $this->resolveSessionKey($request);
        $connection = $whatsApp->getStatus($sessionKey);

        $latestLogsByCustomer = CrmRecoveryLog::query()
            ->where('status', 'sent')
            ->latest('sent_at')
            ->get()
            ->unique('customer_id')
            ->keyBy('customer_id');

        $customers = Customer::query()
            ->where('is_active', true)
            ->orderByRaw('last_order_at IS NULL ASC, last_order_at ASC')
            ->get()
            ->map(function (Customer $customer) use ($latestLogsByCustomer): array {
                $fullName = trim(($customer->first_name ?: '').' '.($customer->last_name ?: '')) ?: $customer->name;
                $daysInactive = $customer->last_order_at
                    ? (int) $customer->last_order_at->diffInDays(now())
                    : null;
                $lastLog = $latestLogsByCustomer->get($customer->id);

                return [
                    'id' => $customer->id,
                    'name' => $fullName,
                    'first_name' => $customer->first_name ?: explode(' ', $fullName)[0],
                    'phone' => $customer->phone,
                    'segment' => $customer->segment,
                    'orders_count' => (int) $customer->orders_count,
                    'total_spent' => (float) $customer->total_spent,
                    'last_order_at' => $customer->last_order_at?->toIso8601String(),
                    'last_order_formatted' => $customer->last_order_at?->format('d/m/Y'),
                    'days_inactive' => $daysInactive,
                    'last_recovery_at' => $lastLog?->sent_at?->toIso8601String(),
                    'last_recovery_formatted' => $lastLog?->sent_at?->format('d/m/Y H:i'),
                    'last_recovery_coupon' => $lastLog?->coupon_code,
                    'last_recovery_days_ago' => $lastLog?->sent_at ? (int) $lastLog->sent_at->diffInDays(now()) : null,
                ];
            });

        $coupons = Coupon::query()
            ->where('is_active', true)
            ->latest('id')
            ->get()
            ->filter(fn (Coupon $c): bool => $c->isCurrentlyAvailable())
            ->values()
            ->map(fn (Coupon $c): array => [
                'id' => $c->id,
                'code' => $c->code,
                'name' => $c->name,
                'discount_type' => $c->discount_type,
                'discount_value' => (float) $c->discount_value,
                'max_discount_amount' => $c->max_discount_amount !== null ? (float) $c->max_discount_amount : null,
                'min_order_value' => $c->min_order_value !== null ? (float) $c->min_order_value : null,
                'max_uses' => $c->max_uses,
                'used_count' => (int) $c->used_count,
                'expires_at' => $c->expires_at?->format('d/m/Y'),
                'formatted_discount' => $c->formattedDiscount(),
            ]);

        $recentLogs = CrmRecoveryLog::query()
            ->with('customer:id,name,first_name,last_name')
            ->latest('sent_at')
            ->take(25)
            ->get()
            ->map(function (CrmRecoveryLog $log): array {
                $customerName = $log->customer
                    ? (trim(($log->customer->first_name ?: '').' '.($log->customer->last_name ?: '')) ?: $log->customer->name)
                    : 'Cliente removido';

                return [
                    'id' => $log->id,
                    'customer_name' => $customerName,
                    'phone' => $log->phone,
                    'coupon_code' => $log->coupon_code,
                    'days_inactive' => $log->days_inactive,
                    'status' => $log->status,
                    'error_message' => $log->error_message,
                    'sent_at' => $log->sent_at?->format('d/m/Y H:i'),
                ];
            });

        return Inertia::render('Crm/Recovery', [
            'customers' => $customers,
            'coupons' => $coupons,
            'recentLogs' => $recentLogs,
            'whatsappConnection' => $connection,
            'storeName' => $store?->display_name ?: $store?->trade_name ?: $store?->legal_name ?: 'Nossa Loja',
        ]);
    }

    public function send(Request $request, WhatsAppService $whatsApp): RedirectResponse
    {
        $store = $request->user()?->store;
        $storeId = $store?->id;

        $validated = $request->validate([
            'customer_ids' => ['required', 'array', 'min:1', 'max:100'],
            'customer_ids.*' => ['integer', Rule::exists('customers', 'id')->where('store_id', $storeId)],
            'coupon_id' => ['nullable', 'integer', Rule::exists('coupons', 'id')->where('store_id', $storeId)],
            'message' => ['required', 'string', 'min:5', 'max:2000'],
        ], [
            'customer_ids.required' => 'Selecione ao menos um cliente para enviar.',
            'customer_ids.min' => 'Selecione ao menos um cliente para enviar.',
            'message.required' => 'Escreva a mensagem que será enviada no WhatsApp.',
        ]);

        $sessionKey = $this->resolveSessionKey($request);
        $connection = $whatsApp->getStatus($sessionKey);

        if (($connection['status'] ?? 'disconnected') !== 'connected') {
            return back()->with(
                'error',
                'Seu WhatsApp não está conectado. Conecte em WhatsApp -> QR Code ou use o envio manual pelo botão Abrir WhatsApp.'
            );
        }

        $coupon = ! empty($validated['coupon_id']) ? Coupon::find($validated['coupon_id']) : null;
        $customers = Customer::whereIn('id', $validated['customer_ids'])->get();
        $storeName = $store?->display_name ?: $store?->trade_name ?: $store?->legal_name ?: 'Nossa Loja';

        $sentCount = 0;
        $failedCount = 0;

        foreach ($customers as $customer) {
            $phone = trim((string) $customer->phone);
            $daysInactive = $customer->last_order_at
                ? (int) $customer->last_order_at->diffInDays(now())
                : 0;

            if ($phone === '' || strlen(preg_replace('/\D/', '', $phone)) < 10) {
                $failedCount++;
                CrmRecoveryLog::create([
                    'customer_id' => $customer->id,
                    'coupon_id' => $coupon?->id,
                    'coupon_code' => $coupon?->code,
                    'days_inactive' => $daysInactive,
                    'phone' => $phone ?: '-',
                    'message' => $validated['message'],
                    'status' => 'failed',
                    'error_message' => 'Telefone inválido ou não cadastrado.',
                    'sent_by' => $request->user()?->id,
                    'sent_at' => now(),
                ]);

                continue;
            }

            $personalizedMessage = $this->renderMessage(
                template: $validated['message'],
                customer: $customer,
                daysInactive: $daysInactive,
                coupon: $coupon,
                storeName: $storeName,
            );

            $ok = $whatsApp->sendMessage($sessionKey, $phone, $personalizedMessage);

            if ($ok) {
                $sentCount++;
            } else {
                $failedCount++;
            }

            CrmRecoveryLog::create([
                'customer_id' => $customer->id,
                'coupon_id' => $coupon?->id,
                'coupon_code' => $coupon?->code,
                'days_inactive' => $daysInactive,
                'phone' => $phone,
                'message' => $personalizedMessage,
                'status' => $ok ? 'sent' : 'failed',
                'error_message' => $ok ? null : 'Falha ao entregar mensagem no WhatsApp.',
                'sent_by' => $request->user()?->id,
                'sent_at' => now(),
            ]);
        }

        if ($sentCount > 0 && $failedCount === 0) {
            return back()->with('success', "Campanha enviada! {$sentCount} mensagem(ns) entregue(s) no WhatsApp.");
        }

        if ($sentCount > 0 && $failedCount > 0) {
            return back()->with('success', "{$sentCount} mensagem(ns) enviada(s) e {$failedCount} falha(s). Confira o histórico abaixo.");
        }

        return back()->with('error', "Não foi possível enviar as mensagens ({$failedCount} falha(s)). Verifique os números ou a conexão do WhatsApp.");
    }

    private function renderMessage(
        string $template,
        Customer $customer,
        int $daysInactive,
        ?Coupon $coupon,
        string $storeName,
    ): string {
        $fullName = trim(($customer->first_name ?: '').' '.($customer->last_name ?: '')) ?: $customer->name;
        $firstName = $customer->first_name ?: explode(' ', $fullName)[0] ?: 'Cliente';

        $couponCode = $coupon?->code ?? 'SEM CUPOM';
        $discountText = $coupon ? $coupon->formattedDiscount() : 'condição especial';
        $expiryText = $coupon?->expires_at ? $coupon->expires_at->format('d/m/Y') : 'por tempo limitado';
        $minOrderText = ($coupon && $coupon->min_order_value !== null && $coupon->min_order_value > 0)
            ? 'pedido mínimo R$ '.number_format($coupon->min_order_value, 2, ',', '.')
            : 'sem valor mínimo';

        return strtr($template, [
            '{nome}' => $firstName,
            '{nome_completo}' => $fullName,
            '{dias}' => (string) $daysInactive,
            '{cupom}' => $couponCode,
            '{desconto}' => $discountText,
            '{validade}' => $expiryText,
            '{minimo}' => $minOrderText,
            '{loja}' => $storeName,
        ]);
    }
}
