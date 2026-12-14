<?php

namespace App\Http\Controllers\Payments;

use App\Http\Controllers\Controller;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\StorePaymentConfig;
use App\Services\OrderService;
use App\Services\Payments\MercadoPagoPointService;
use App\Services\TablePixSettlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MercadoPagoWebhookController extends Controller
{
    public function handle(
        Request $request,
        TablePixSettlementService $tablePixSettlement,
        OrderService $orderService,
        MercadoPagoPointService $pointService,
    ): JsonResponse {
        if (! $this->verifySignature($request)) {
            return response()->json(['error' => 'Invalid signature'], 401);
        }

        $type = (string) ($request->input('type') ?? $request->input('topic') ?? '');
        $paymentId = (string) ($request->input('data.id') ?? $request->query('data_id') ?? $request->query('id') ?? '');

        if (in_array($type, ['orders', 'order'], true) && $paymentId !== '') {
            $pointTransaction = PaymentTransaction::withoutGlobalScopes()
                ->where('provider', 'mercadopago')
                ->where('billing_type', 'POINT')
                ->where('external_payment_id', $paymentId)
                ->first();

            if (! $pointTransaction || $pointTransaction->status !== 'PENDING') {
                return response()->json(['status' => 'ignored'], 200);
            }

            try {
                $pointOrder = $pointService->fetchOrder($pointTransaction);
                $status = $pointService->synchronize($pointTransaction, $pointOrder);
            } catch (\Throwable $exception) {
                Log::warning('Mercado Pago Point notification could not be synchronized', [
                    'transaction_id' => $pointTransaction->id,
                    'error' => $exception->getMessage(),
                ]);

                return response()->json(['error' => 'Unable to verify Point order'], 502);
            }

            return response()->json(['status' => $status], 200);
        }

        if ($type !== 'payment' || $paymentId === '') {
            return response()->json(['status' => 'ignored'], 200);
        }

        $transactionPreview = PaymentTransaction::withoutGlobalScopes()
            ->where('provider', 'mercadopago')
            ->where('external_payment_id', $paymentId)
            ->first();

        if (! $transactionPreview) {
            return response()->json(['status' => 'ignored', 'reason' => 'not_found'], 200);
        }

        if ($transactionPreview->status === 'CANCELLED') {
            return response()->json(['status' => 'ignored', 'reason' => 'cancelled'], 200);
        }

        $config = StorePaymentConfig::where('store_id', $transactionPreview->store_id)
            ->where('provider', 'mercadopago')
            ->first();

        if (! $config || ! $config->mp_access_token) {
            return response()->json(['status' => 'ignored', 'reason' => 'no_token'], 200);
        }

        $mpResponse = Http::withToken($config->mp_access_token)
            ->timeout(10)
            ->get("https://api.mercadopago.com/v1/payments/{$paymentId}");

        if (! $mpResponse->successful()) {
            return response()->json(['error' => 'Failed to verify payment'], 502);
        }

        $mpStatus = (string) $mpResponse->json('status');
        if ($mpStatus !== 'approved') {
            $terminalStatus = match ($mpStatus) {
                'rejected' => 'REJECTED',
                'cancelled' => 'CANCELLED',
                'refunded' => 'REFUNDED',
                default => null,
            };

            if ($terminalStatus !== null) {
                $transactionPreview->update(['status' => $terminalStatus]);
                if (in_array($terminalStatus, ['REJECTED', 'CANCELLED'], true) && $transactionPreview->order_id) {
                    $order = Order::withoutGlobalScopes()
                        ->where('store_id', $transactionPreview->store_id)
                        ->whereKey($transactionPreview->order_id)
                        ->where('status', 'pending')
                        ->first();

                    if ($order) {
                        $orderService->cancelUnpaidOrderAndRestoreStock($order);
                    }
                }
            }

            return response()->json(['status' => $terminalStatus ?? 'PENDING', 'mp_status' => $mpStatus], 200);
        }

        try {
            DB::transaction(function () use ($paymentId, $tablePixSettlement): void {
                $transaction = PaymentTransaction::withoutGlobalScopes()
                    ->where('provider', 'mercadopago')
                    ->where('external_payment_id', $paymentId)
                    ->lockForUpdate()
                    ->first();

                if (! $transaction || in_array($transaction->status, ['PAID', 'CANCELLED'], true)) {
                    return;
                }

                $transaction->update(['status' => 'PAID', 'paid_at' => now()]);
                if (! $transaction->order_id) {
                    return;
                }

                $order = Order::withoutGlobalScopes()->where('id', $transaction->order_id)->lockForUpdate()->first();
                if (! $order) {
                    return;
                }

                $order->update([
                    'status' => $transaction->channel === 'delivery' ? 'pending' : 'completed',
                    'amount_paid' => $transaction->amount,
                ]);

                if ($transaction->channel === 'pdv') {
                    $openRegister = CashRegister::withoutGlobalScopes()
                        ->where('store_id', $transaction->store_id)
                        ->where('status', 'open')
                        ->latest('opened_at')
                        ->first();

                    if ($openRegister) {
                        CashMovement::create([
                            'store_id' => $transaction->store_id,
                            'cash_register_id' => $openRegister->id,
                            'order_id' => $order->id,
                            'user_id' => $order->user_id,
                            'type' => 'sale',
                            'payment_method' => 'pix',
                            'amount' => $transaction->amount,
                            'description' => "Venda Pix MP #{$order->code}",
                        ]);
                    }
                }

                if ($transaction->channel === 'salao') {
                    $tablePixSettlement->settle($transaction, $order);
                }
            });
        } catch (\Throwable $exception) {
            Log::error('MercadoPago webhook error', [
                'message' => $exception->getMessage(),
                'payment_id' => $paymentId,
            ]);

            return response()->json(['error' => 'Internal error'], 500);
        }

        return response()->json(['status' => 'ok'], 200);
    }

    protected function verifySignature(Request $request): bool
    {
        $secret = (string) config('services.mercadopago.webhook_secret', '');
        if ($secret === '') {
            return true;
        }

        $xSignature = (string) $request->header('x-signature', '');
        $xRequestId = (string) $request->header('x-request-id', '');
        $dataId = (string) ($request->input('data.id') ?? $request->query('data.id') ?? '');

        if ($xSignature === '' || $xRequestId === '' || $dataId === '') {
            return false;
        }

        $parts = [];
        foreach (explode(',', $xSignature) as $part) {
            [$key, $value] = array_pad(explode('=', trim($part), 2), 2, '');
            $parts[$key] = $value;
        }

        $timestamp = $parts['ts'] ?? '';
        $signature = $parts['v1'] ?? '';
        if ($timestamp === '' || $signature === '') {
            return false;
        }

        $manifest = "id:{$dataId};request-id:{$xRequestId};ts:{$timestamp};";

        return hash_equals(hash_hmac('sha256', $manifest, $secret), $signature);
    }
}
