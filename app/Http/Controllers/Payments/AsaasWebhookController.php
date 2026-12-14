<?php

namespace App\Http\Controllers\Payments;

use App\Http\Controllers\Controller;
use App\Models\CashMovement;
use App\Models\CashRegister;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Services\TablePixSettlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AsaasWebhookController extends Controller
{
    public function handle(Request $request, TablePixSettlementService $tablePixSettlement): JsonResponse
    {
        $event = (string) $request->input('event', '');
        $paymentPayload = $request->input('payment', []);
        $asaasPaymentId = $paymentPayload['id'] ?? null;
        $externalReference = $paymentPayload['externalReference'] ?? null;

        if (! in_array($event, ['PAYMENT_RECEIVED', 'PAYMENT_CONFIRMED'], true)) {
            return response()->json(['status' => 'ignored', 'event' => $event], 200);
        }

        if (! $asaasPaymentId && ! $externalReference) {
            return response()->json(['status' => 'ignored', 'reason' => 'missing_reference'], 200);
        }

        try {
            DB::transaction(function () use ($asaasPaymentId, $externalReference, $tablePixSettlement): void {
                $query = PaymentTransaction::withoutGlobalScopes();
                if ($asaasPaymentId) {
                    $query->where('asaas_payment_id', $asaasPaymentId);
                } else {
                    $query->where('order_id', $externalReference);
                }

                $transaction = $query->lockForUpdate()->first();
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

                if ($transaction->channel === 'delivery') {
                    $order->update(['amount_paid' => $transaction->amount]);
                } else {
                    $order->update(['status' => 'completed', 'amount_paid' => $transaction->amount]);
                }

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
                            'description' => "Venda Pix #{$order->code}",
                        ]);
                    }
                }

                if ($transaction->channel === 'salao') {
                    $tablePixSettlement->settle($transaction, $order);
                }
            });
        } catch (\Throwable $exception) {
            Log::error('Asaas webhook processing error', [
                'message' => $exception->getMessage(),
                'payment_id' => $asaasPaymentId,
            ]);

            return response()->json(['error' => 'Internal error'], 500);
        }

        return response()->json(['status' => 'ok'], 200);
    }
}
