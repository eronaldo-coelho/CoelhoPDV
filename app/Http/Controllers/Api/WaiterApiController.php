<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaymentTransaction;
use App\Models\RestaurantTable;
use App\Models\StorePaymentConfig;
use App\Models\TableSession;
use App\Services\Payments\PaymentOrchestrator;
use App\Services\WaiterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use RuntimeException;

class WaiterApiController extends Controller
{
    public function __construct(private readonly WaiterService $service) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->loadMissing('roleRelation');
        $isAdmin = $user->role === 'admin' || (bool) $user->roleRelation?->is_admin;
        $validated = $request->validate([
            'status' => ['sometimes', 'string', 'in:ready,served,all'],
            'date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'waiter_id' => ['sometimes', 'nullable', 'integer', Rule::exists('users', 'id')->where('store_id', $user->store_id)],
            'table_id' => ['sometimes', 'nullable', 'integer', Rule::exists('restaurant_tables', 'id')->where('store_id', $user->store_id)],
        ]);

        $date = $isAdmin ? ($validated['date'] ?? now()->toDateString()) : null;
        $waiters = $isAdmin ? $this->service->waiterOptions((int) $user->store_id) : [];
        $waiterIds = array_column($waiters, 'id');
        $tipTotals = $isAdmin
            ? $this->service->tipTotalsByWaiter((int) $user->store_id, $waiterIds, $date)
            : [];
        $waitersWithTips = array_map(fn (array $waiter): array => [
            ...$waiter,
            'tips' => $tipTotals[$waiter['id']] ?? 0.0,
        ], $waiters);

        $response = [
            'pedidos' => $this->service->ticketsForWaiter(
                (int) $user->store_id,
                (int) $user->id,
                $validated['status'] ?? 'ready',
                $isAdmin,
                $isAdmin && isset($validated['waiter_id']) ? (int) $validated['waiter_id'] : null,
                $isAdmin && isset($validated['table_id']) ? (int) $validated['table_id'] : null,
                $date,
            ),
            'gorjeta_hoje' => $isAdmin
                ? array_sum(array_column($waitersWithTips, 'tips'))
                : $this->service->tipsForWaiterToday((int) $user->store_id, (int) $user->id),
        ];

        if ($isAdmin) {
            $response['gorjetas_por_garcom'] = $waitersWithTips;
            $response['filtros'] = [
                'date' => $date,
                'waiter_id' => $validated['waiter_id'] ?? null,
                'table_id' => $validated['table_id'] ?? null,
            ];
            $response['mesas'] = RestaurantTable::query()
                ->where('store_id', $user->store_id)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name']);
        }

        return response()->json($response);
    }

    public function deliver(Request $request, int $id): JsonResponse
    {
        $user = $request->user()->loadMissing('roleRelation');
        $ticket = $this->service->markTicketDelivered(
            $id,
            (int) $user->store_id,
            (int) $user->id,
            $user->role === 'admin' || (bool) $user->roleRelation?->is_admin,
        );

        return response()->json(['message' => 'Pedido marcado como entregue.', 'pedido' => $ticket]);
    }

    public function createPixCharge(Request $request, int $id, PaymentOrchestrator $orchestrator): JsonResponse
    {
        $validated = $request->validate([
            'customer_cpf' => ['nullable', 'string', 'min:11', 'max:18'],
        ]);
        $storeId = (int) $request->user()->store_id;

        if (! StorePaymentConfig::query()->where('store_id', $storeId)->whereIn('provider', ['asaas', 'mercadopago'])->where('is_active', true)->exists()) {
            return response()->json(['error' => 'Pix automático (Asaas ou Mercado Pago) não configurado para esta loja.'], 422);
        }

        try {
            $transaction = $this->service->createTablePixCharge(
                $id,
                $request->user(),
                $orchestrator,
                $validated['customer_cpf'] ?? null,
            );
        } catch (RuntimeException $exception) {
            if (str_contains(mb_strtolower($exception->getMessage()), 'cpf') || str_contains(mb_strtolower($exception->getMessage()), 'cnpj')) {
                return response()->json([
                    'requires_customer_cpf' => true,
                    'error' => $exception->getMessage(),
                ], 422);
            }

            return response()->json(['error' => 'Não foi possível gerar a cobrança Pix agora.'], 502);
        }

        return response()->json($this->pixPayload($transaction));
    }

    public function pixStatus(Request $request, int $id): JsonResponse
    {
        $transaction = PaymentTransaction::query()
            ->where('store_id', $request->user()->store_id)
            ->where('channel', 'salao')
            ->with('order:id,table_session_id')
            ->find($id);
        abort_unless($transaction && $transaction->order?->table_session_id, 404);

        $session = TableSession::query()
            ->where('store_id', $request->user()->store_id)
            ->whereKey($transaction->order->table_session_id)
            ->where(function ($query) use ($request): void {
                $query->where('waiter_user_id', $request->user()->id)
                    ->orWhereNull('waiter_user_id');
            })
            ->first();
        abort_unless($session, 404);

        return response()->json([
            'transaction_id' => $transaction->id,
            'session_id' => $session->id,
            'order_id' => $transaction->order_id,
            'status' => $transaction->status,
            'paid_at' => $transaction->paid_at?->toIso8601String(),
            'session_status' => $session->status,
        ]);
    }

    /** @return array<string, mixed> */
    private function pixPayload(PaymentTransaction $transaction): array
    {
        return [
            'transaction_id' => $transaction->id,
            'session_id' => $transaction->order?->table_session_id,
            'order_id' => $transaction->order_id,
            'order_code' => $transaction->order?->code,
            'provider' => $transaction->provider,
            'external_payment_id' => $transaction->external_payment_id,
            'amount' => $transaction->amount,
            'status' => $transaction->status,
            'qr_code_base64' => $transaction->pix_qr_code_base64,
            'copy_paste' => $transaction->pix_copy_paste,
        ];
    }
}
