<?php

namespace App\Services;

use App\Models\KitchenTicket;
use App\Models\Order;
use App\Models\PaymentTransaction;
use App\Models\TablePayment;
use App\Models\TableSession;

class TablePixSettlementService
{
    public function settle(PaymentTransaction $transaction, Order $order): void
    {
        if ($transaction->channel !== 'salao' || ! $order->table_session_id) {
            return;
        }

        $session = TableSession::withoutGlobalScopes()
            ->where('store_id', $transaction->store_id)
            ->lockForUpdate()
            ->find($order->table_session_id);

        if (! $session) {
            return;
        }

        TablePayment::create([
            'store_id' => $transaction->store_id,
            'table_session_id' => $session->id,
            'order_id' => $order->id,
            'user_id' => $order->user_id,
            'amount' => $transaction->amount,
            'method' => $transaction->billing_type === 'POINT' ? 'mercadopago_point' : 'pix',
            'reference' => $transaction->external_payment_id,
            'notes' => $transaction->billing_type === 'POINT'
                ? 'Pagamento confirmado na maquininha Mercado Pago'
                : 'Pix confirmado via '.ucfirst($transaction->provider),
            'paid_at' => $transaction->paid_at ?? now(),
        ]);

        if (! in_array($session->status, [TableSession::STATUS_OPEN, TableSession::STATUS_SETTLING], true)) {
            return;
        }

        $hasUndeliveredTickets = KitchenTicket::withoutGlobalScopes()
            ->where('store_id', $session->store_id)
            ->where('table_session_id', $session->id)
            ->whereIn('status', [KitchenTicket::STATUS_QUEUED, KitchenTicket::STATUS_PREPARING, KitchenTicket::STATUS_READY])
            ->exists();

        if ($hasUndeliveredTickets) {
            $session->update([
                'status' => TableSession::STATUS_SETTLING,
                'settling_at' => $session->settling_at ?? now(),
            ]);

            return;
        }

        $session->update([
            'status' => TableSession::STATUS_CLOSED,
            'closed_at' => now(),
        ]);
    }
}
