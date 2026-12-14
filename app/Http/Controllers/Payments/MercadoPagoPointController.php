<?php

namespace App\Http\Controllers\Payments;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\DeliveryDriver;
use App\Models\PaymentTransaction;
use App\Models\TableSession;
use App\Services\OrderService;
use App\Services\Payments\MercadoPagoPointService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MercadoPagoPointController extends Controller
{
    public function terminals(Request $request, MercadoPagoPointService $pointService): JsonResponse
    {
        try {
            return response()->json(['terminals' => $pointService->listTerminals($request->user()->store)]);
        } catch (\Throwable) {
            return response()->json(['message' => 'Não foi possível carregar as maquininhas. Reconecte o Mercado Pago e tente novamente.'], 422);
        }
    }

    public function storePosOrder(Request $request, OrderService $orderService, MercadoPagoPointService $pointService): JsonResponse
    {
        return $this->createChannelOrder($request, 'pdv', $orderService, $pointService);
    }

    public function storeDeliveryOrder(Request $request, OrderService $orderService, MercadoPagoPointService $pointService): JsonResponse
    {
        return $this->createChannelOrder($request, 'delivery', $orderService, $pointService);
    }

    public function storeTablePayment(Request $request, TableSession $session, MercadoPagoPointService $pointService): JsonResponse
    {
        abort_unless((int) $session->store_id === (int) $request->user()->store_id, 404);

        $validated = $request->validate([
            'discount' => ['nullable', 'numeric', 'min:0'],
            'tip' => ['nullable', 'numeric', 'min:0'],
        ]);

        try {
            $transaction = $pointService->createTableTransaction(
                $session,
                (int) $request->user()->id,
                (float) ($validated['discount'] ?? 0),
                (float) ($validated['tip'] ?? 0),
            );
        } catch (\RuntimeException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json($this->transactionPayload($transaction));
    }

    public function status(Request $request, PaymentTransaction $transaction, MercadoPagoPointService $pointService): JsonResponse
    {
        abort_unless(
            (int) $transaction->store_id === (int) $request->user()->store_id && $transaction->billing_type === 'POINT',
            404,
        );
        $this->authorizeChannel($request, (string) $transaction->channel);

        if ($transaction->status === 'PENDING') {
            try {
                $transaction->refresh();
                $remoteOrder = $transaction->external_payment_id
                    ? $pointService->fetchOrder($transaction)
                    : $pointService->findOrderByReference($transaction);

                if ($remoteOrder !== null) {
                    $pointService->synchronize($transaction, $remoteOrder);
                }
                $transaction->refresh();
            } catch (\Throwable) {
                // A indisponibilidade temporária não deve encerrar o polling da tela.
            }
        }

        return response()->json([
            'transaction_id' => $transaction->id,
            'order_id' => $transaction->order_id,
            'order_code' => $transaction->order?->code,
            'amount' => (float) $transaction->amount,
            'status' => $transaction->status,
        ]);
    }

    public function cancel(Request $request, PaymentTransaction $transaction, MercadoPagoPointService $pointService): JsonResponse
    {
        abort_unless(
            (int) $transaction->store_id === (int) $request->user()->store_id && $transaction->billing_type === 'POINT',
            404,
        );
        $this->authorizeChannel($request, (string) $transaction->channel);

        try {
            $status = $pointService->cancel($transaction);
        } catch (\RuntimeException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json(['status' => $status]);
    }

    private function createChannelOrder(
        Request $request,
        string $channel,
        OrderService $orderService,
        MercadoPagoPointService $pointService,
    ): JsonResponse {
        $store = $request->user()->store;
        $validated = $request->validate([
            'customer_id' => ['nullable', Rule::exists('customers', 'id')->where('store_id', $store->id)],
            'customer_address_id' => ['nullable', 'integer'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'coupon_code' => ['nullable', 'string', 'max:40'],
            'delivery_fee' => ['nullable', 'numeric', 'min:0'],
            'delivery_address' => [$channel === 'delivery' ? 'required_without:customer_address_id' : 'nullable', 'string', 'max:255'],
            'delivery_neighborhood' => ['nullable', 'string', 'max:120'],
            'driver_name' => ['nullable', 'string', 'max:100'],
            'driver_id' => [$channel === 'delivery' ? 'nullable' : 'prohibited', 'integer', Rule::exists('delivery_drivers', 'id')->where('store_id', $store->id)->where('is_active', true)],
            'notes' => ['nullable', 'string', 'max:500'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.product_id' => ['required', 'integer', Rule::exists('products', 'id')->where('store_id', $store->id)],
            'items.*.quantity' => ['required', 'integer', 'min:1'],
            'items.*.complements' => ['sometimes', 'array'],
            'items.*.complements.*.id' => ['required', 'integer', Rule::exists('complements', 'id')->where('store_id', $store->id)],
        ]);

        if ($channel === 'pdv' && ! CashRegister::ensureOpenForStore($store, (int) $request->user()->id)) {
            return response()->json(['message' => 'Abra o caixa antes de enviar o pagamento para a maquininha.'], 422);
        }

        $terminalId = $pointService->assignedTerminal($store, $channel);
        if (! $terminalId) {
            return response()->json(['message' => 'Configure uma maquininha para este canal em Formas de Pagamento.'], 422);
        }

        $order = $orderService->createOrder([
            ...$validated,
            'driver_name' => ! empty($validated['driver_id'])
                ? DeliveryDriver::where('store_id', $store->id)->findOrFail($validated['driver_id'])->name
                : ($validated['driver_name'] ?? null),
            'store_id' => $store->id,
            'channel' => $channel,
            'payment_method' => 'mercadopago_point',
            'status' => 'pending',
            'amount_paid' => 0,
        ], (int) $request->user()->id);

        try {
            $transaction = $pointService->createTransaction($order, $channel, $terminalId);
        } catch (\RuntimeException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        return response()->json($this->transactionPayload($transaction));
    }

    /** @return array{transaction_id: int, order_id: int, order_code: string, amount: float, status: string} */
    private function transactionPayload(PaymentTransaction $transaction): array
    {
        return [
            'transaction_id' => $transaction->id,
            'order_id' => (int) $transaction->order_id,
            'order_code' => (string) $transaction->order?->code,
            'amount' => (float) $transaction->amount,
            'status' => $transaction->status,
        ];
    }

    private function authorizeChannel(Request $request, string $channel): void
    {
        $permission = match ($channel) {
            'pdv' => 'pdv',
            'delivery' => 'delivery',
            'salao' => 'salao',
            default => null,
        };

        abort_unless($permission !== null && $request->user()->hasPermission($permission), 403);
    }
}
