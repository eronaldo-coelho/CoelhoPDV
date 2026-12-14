<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class WhatsAppService
{
    private string $baseUrl;

    public function __construct()
    {
        $this->baseUrl = rtrim((string) env('WHATSAPP_SERVICE_URL', 'http://127.0.0.1:3010'), '/');
    }

    public static function sessionKeyForStore(int|string $storeId): string
    {
        return 'store:'.$storeId;
    }

    /**
     * @return array{status: string, qr: string|null, phone: string|null, service_online: bool}
     */
    public function getStatus(int|string $sessionKey): array
    {
        try {
            $response = Http::timeout(5)->get("{$this->baseUrl}/status", [
                'sessionKey' => (string) $sessionKey,
            ]);

            if ($response->successful()) {
                $data = $response->json();

                return [
                    'status' => $data['status'] ?? 'disconnected',
                    'qr' => $data['qr'] ?? null,
                    'phone' => $data['phone'] ?? null,
                    'service_online' => true,
                ];
            }
        } catch (\Throwable $e) {
            Log::warning('WhatsApp service unreachable: '.$e->getMessage());
        }

        return [
            'status' => 'disconnected',
            'qr' => null,
            'phone' => null,
            'service_online' => false,
        ];
    }

    /**
     * @return array{status: string, qr: string|null, phone: string|null, service_online: bool}
     */
    public function refreshQr(int|string $sessionKey): array
    {
        try {
            $response = Http::timeout(8)->post("{$this->baseUrl}/refresh-qr", [
                'sessionKey' => (string) $sessionKey,
            ]);

            if ($response->successful()) {
                $data = $response->json();

                return [
                    'status' => $data['status'] ?? 'connecting',
                    'qr' => $data['qr'] ?? null,
                    'phone' => $data['phone'] ?? null,
                    'service_online' => true,
                ];
            }
        } catch (\Throwable $e) {
            Log::warning('WhatsApp refresh-qr failed: '.$e->getMessage());
        }

        return [
            'status' => 'disconnected',
            'qr' => null,
            'phone' => null,
            'service_online' => false,
        ];
    }

    /**
     * @return array{status: string, qr: string|null, phone: string|null, service_online: bool}
     */
    public function disconnect(int|string $sessionKey): array
    {
        try {
            $response = Http::timeout(5)->post("{$this->baseUrl}/disconnect", [
                'sessionKey' => (string) $sessionKey,
            ]);

            if ($response->successful()) {
                $data = $response->json();

                return [
                    'status' => $data['status'] ?? 'disconnected',
                    'qr' => null,
                    'phone' => null,
                    'service_online' => true,
                ];
            }
        } catch (\Throwable $e) {
            Log::warning('WhatsApp disconnect failed: '.$e->getMessage());
        }

        return [
            'status' => 'disconnected',
            'qr' => null,
            'phone' => null,
            'service_online' => false,
        ];
    }

    public function sendMessage(int|string $sessionKey, string $phone, string $message): bool
    {
        try {
            $response = Http::timeout(8)->post("{$this->baseUrl}/send-message", [
                'sessionKey' => (string) $sessionKey,
                'phone' => $phone,
                'message' => $message,
            ]);

            return $response->successful() && ($response->json('success') === true);
        } catch (\Throwable $e) {
            Log::warning('WhatsApp sendMessage failed: '.$e->getMessage());

            return false;
        }
    }

    public function sendOrderStatusNotification(Order $order, string $newStatus): void
    {
        $order->loadMissing(['customer', 'items']);
        $phone = $order->customer?->phone;

        if (empty($phone) || empty($order->store_id)) {
            return;
        }

        $customerName = $order->customer?->name ?: 'Cliente';
        $code = $order->code;

        $isBotOrder = str_contains((string) $order->notes, 'Bot WhatsApp');

        $header = match ($newStatus) {
            'preparing' => $isBotOrder
                ? "Olá, {$customerName}! Seu pedido *{$code}* criado pelo *Bot* foi *confirmado* e já está sendo *preparado* com todo cuidado."
                : "Olá, {$customerName}! Seu pedido *{$code}* já está sendo *preparado* com todo cuidado.",
            'out_for_delivery' => "Olá, {$customerName}! Seu pedido *{$code}* *saiu para entrega*! Em breve chegará até você.",
            'delivered' => "Olá, {$customerName}! Seu pedido *{$code}* foi *entregue*. Obrigado pela preferência!",
            'cancelled' => "Olá, {$customerName}! Infelizmente seu pedido *{$code}* foi *cancelado*.",
            'ready_for_delivery' => "Olá, {$customerName}! Seu pedido *{$code}* está pronto e aguardando o entregador.",
            default => "Olá, {$customerName}! O status do seu pedido *{$code}* foi atualizado para: *{$newStatus}*.",
        };

        $lines = [$header];

        if ($order->items->isNotEmpty()) {
            $lines[] = '';
            $lines[] = '*Itens do pedido:*';
            foreach ($order->items as $item) {
                $itemTotal = number_format((float) $item->total_price, 2, ',', '.');
                $lines[] = "• {$item->quantity}x {$item->product_name} — R$ {$itemTotal}";
                if (! empty($item->complements) && is_array($item->complements)) {
                    foreach ($item->complements as $comp) {
                        $compName = $comp['name'] ?? '';
                        $compPrice = (float) ($comp['price'] ?? 0);
                        $priceText = $compPrice > 0 ? ' (+R$ '.number_format($compPrice, 2, ',', '.').')' : '';
                        if ($compName !== '') {
                            $lines[] = "   + {$compName}{$priceText}";
                        }
                    }
                }
            }
        }

        $lines[] = '';
        $lines[] = '*Resumo:*';
        $lines[] = 'Subtotal: R$ '.number_format((float) $order->subtotal, 2, ',', '.');

        if ((float) $order->discount > 0) {
            $lines[] = 'Desconto: -R$ '.number_format((float) $order->discount, 2, ',', '.');
        }

        $lines[] = 'Frete: R$ '.number_format((float) $order->delivery_fee, 2, ',', '.');
        $lines[] = '*Total: R$ '.number_format((float) $order->total, 2, ',', '.').'*';

        if (! empty($order->delivery_address)) {
            $address = $order->delivery_address;
            if (! empty($order->delivery_neighborhood)) {
                $address .= " ({$order->delivery_neighborhood})";
            }
            $lines[] = '';
            $lines[] = "*Endereço:* {$address}";
        }

        $statusMessage = implode("\n", $lines);

        $this->sendMessage(self::sessionKeyForStore($order->store_id), $phone, $statusMessage);
    }
}
