<?php

namespace App\Http\Controllers\WhatsApp;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Services\WhatsAppBotService;
use App\Services\WhatsAppService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WhatsAppController extends Controller
{
    private function resolveSessionKey(Request $request): string
    {
        $storeId = $request->user()?->store_id;
        abort_unless($storeId, 403);

        return WhatsAppService::sessionKeyForStore($storeId);
    }

    public function index(Request $request, WhatsAppService $whatsApp): Response
    {
        return Inertia::render('WhatsApp/Connection', [
            'initialConnection' => $whatsApp->getStatus($this->resolveSessionKey($request)),
        ]);
    }

    public function status(Request $request, WhatsAppService $whatsApp): JsonResponse
    {
        return response()->json(
            $whatsApp->getStatus($this->resolveSessionKey($request))
        );
    }

    public function refreshQr(Request $request, WhatsAppService $whatsApp): JsonResponse
    {
        return response()->json(
            $whatsApp->refreshQr($this->resolveSessionKey($request))
        );
    }

    public function disconnect(Request $request, WhatsAppService $whatsApp): JsonResponse
    {
        return response()->json(
            $whatsApp->disconnect($this->resolveSessionKey($request))
        );
    }

    public function bot(Request $request, WhatsAppService $whatsApp): Response
    {
        $sessionKey = $this->resolveSessionKey($request);
        $store = $request->user()?->store;

        if ($store) {
            $hash = substr(hash('sha256', $sessionKey), 0, 24);
            if ($store->whatsapp_session_hash !== $hash) {
                $store->update(['whatsapp_session_hash' => $hash]);
            }
        }

        return Inertia::render('WhatsApp/Bot', [
            'initialConnection' => $whatsApp->getStatus($sessionKey),
            'botSettings' => [
                'enabled' => (bool) ($store?->whatsapp_bot_enabled ?? false),
                'name' => $store?->whatsapp_bot_name ?: WhatsAppBotService::DEFAULT_BOT_NAME,
                'instructions' => $store?->whatsapp_bot_instructions ?: WhatsAppBotService::DEFAULT_BOT_INSTRUCTIONS,
            ],
        ]);
    }

    public function updateBot(Request $request, WhatsAppService $whatsApp): RedirectResponse
    {
        $validated = $request->validate([
            'enabled' => ['required', 'boolean'],
            'name' => ['required', 'string', 'max:60'],
            'instructions' => ['nullable', 'string', 'max:2000'],
        ]);

        $sessionKey = $this->resolveSessionKey($request);
        $store = $request->user()?->store;

        if (! $store) {
            return back()->withErrors(['enabled' => 'Loja não encontrada para este usuário.']);
        }

        if ($validated['enabled']) {
            $status = $whatsApp->getStatus($sessionKey);
            if (($status['status'] ?? 'disconnected') !== 'connected') {
                return back()->withErrors([
                    'enabled' => 'Conecte o WhatsApp na opção Conexão antes de ativar o bot.',
                ]);
            }
        }

        $store->update([
            'whatsapp_bot_enabled' => $validated['enabled'],
            'whatsapp_bot_name' => trim($validated['name']) ?: WhatsAppBotService::DEFAULT_BOT_NAME,
            'whatsapp_bot_instructions' => trim((string) ($validated['instructions'] ?? '')) ?: WhatsAppBotService::DEFAULT_BOT_INSTRUCTIONS,
            'whatsapp_session_hash' => substr(hash('sha256', $sessionKey), 0, 24),
        ]);

        return back()->with('success', 'Configurações do Bot de atendimento salvas com sucesso.');
    }

    public function webhook(Request $request, WhatsAppBotService $botService): JsonResponse
    {
        $sessionKeyHash = trim((string) $request->input('sessionKeyHash', ''));
        $message = trim((string) $request->input('message', ''));

        if ($sessionKeyHash === '' || $message === '') {
            return response()->json(['reply' => null]);
        }

        $store = Store::where('whatsapp_session_hash', $sessionKeyHash)->first();

        if (! $store || substr(hash('sha256', WhatsAppService::sessionKeyForStore($store->id)), 0, 24) !== $sessionKeyHash) {
            return response()->json(['reply' => null]);
        }

        if (! $store || ! $store->whatsapp_bot_enabled) {
            return response()->json(['reply' => null]);
        }

        $from = trim((string) $request->input('from', ''));
        $reply = $botService->generateReply($store, $message, $from);

        return response()->json(['reply' => $reply]);
    }
}
