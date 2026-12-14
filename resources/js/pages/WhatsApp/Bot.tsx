import AppLayout from '@/components/AppLayout';
import { Link, useForm } from '@inertiajs/react';
import { AlertCircle, Bot, CheckCircle2, WifiOff } from 'lucide-react';
import React from 'react';

interface ConnectionState {
    status: 'connected' | 'connecting' | 'disconnected' | string;
    qr: string | null;
    phone: string | null;
    service_online: boolean;
}

interface BotSettings {
    enabled: boolean;
    name: string;
    instructions: string;
}

interface BotProps {
    initialConnection: ConnectionState;
    botSettings: BotSettings;
}

export default function WhatsAppBot({ initialConnection, botSettings }: BotProps) {
    const isConnected = initialConnection.status === 'connected';

    const form = useForm({
        enabled: botSettings.enabled,
        name: botSettings.name || 'Atendente',
        instructions:
            botSettings.instructions ||
            'Responda de forma gentil e neutra, com respostas curtas e objetivas.',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/whatsapp/bot', {
            preserveScroll: true,
        });
    };

    const handleToggle = () => {
        if (!isConnected && !form.data.enabled) {
            return;
        }
        form.setData('enabled', !form.data.enabled);
    };

    return (
        <AppLayout title="Whatsapp - Bot de atendimento">
            <div className="flex w-full min-h-0 flex-1 flex-col gap-6">
                <div className="flex-1 flex flex-col rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex items-center gap-2">
                            <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                                    form.data.enabled
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-slate-100 text-slate-600'
                                }`}
                            >
                                <span
                                    className={`h-2 w-2 rounded-full ${
                                        form.data.enabled ? 'bg-emerald-500' : 'bg-slate-400'
                                    }`}
                                />
                                {form.data.enabled ? 'Bot Ativo' : 'Bot Desativado'}
                            </span>
                        </div>
                    </div>

                    {!isConnected && (
                        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                            <div>
                                <p className="font-semibold">WhatsApp desconectado</p>
                                <p className="mt-0.5">
                                    Para ativar o bot de atendimento, primeiro conecte sua sessão na opção{' '}
                                    <Link href="/whatsapp" className="font-semibold underline hover:text-amber-900">
                                        Conexão
                                    </Link>
                                    .
                                </p>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-6 flex-1 flex flex-col space-y-5">
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <div>
                                <p className="text-sm font-semibold text-slate-900">Status do Bot</p>
                                <p className="text-xs text-slate-500">
                                    Ative ou desative o atendimento automático sem desconectar sua sessão do WhatsApp.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleToggle}
                                disabled={!isConnected && !form.data.enabled}
                                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
                                    form.data.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                                }`}
                                aria-pressed={form.data.enabled}
                            >
                                <span
                                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                        form.data.enabled ? 'translate-x-5' : 'translate-x-0'
                                    }`}
                                />
                            </button>
                        </div>

                        {form.errors.enabled && (
                            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                <AlertCircle className="h-4 w-4 shrink-0" />
                                <span>{form.errors.enabled}</span>
                            </div>
                        )}

                        <div>
                            <label htmlFor="bot_name" className="block text-sm font-semibold text-slate-700">
                                Nome do Bot
                            </label>
                            <input
                                id="bot_name"
                                type="text"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="Atendente"
                                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                                required
                            />
                            {form.errors.name && (
                                <p className="mt-1 text-xs text-red-600">{form.errors.name}</p>
                            )}
                        </div>

                        <div className="flex-1 flex flex-col">
                            <label htmlFor="bot_instructions" className="block text-sm font-semibold text-slate-700">
                                Como o bot deve atender
                            </label>
                            <p className="mt-0.5 text-xs text-slate-500">
                                Defina o tom de voz e o estilo das respostas. O bot informa nome, endereço e horários da loja; para consultar produtos, valores, entrega ou fazer pedidos, ele envia o link do cardápio digital.
                            </p>
                            <textarea
                                id="bot_instructions"
                                rows={6}
                                value={form.data.instructions}
                                onChange={(e) => form.setData('instructions', e.target.value)}
                                placeholder="Responda de forma gentil e neutra, com respostas curtas e objetivas."
                                className="mt-1.5 w-full flex-1 min-h-[200px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                            {form.errors.instructions && (
                                <p className="mt-1 text-xs text-red-600">{form.errors.instructions}</p>
                            )}
                        </div>

                        {form.recentlySuccessful && (
                            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                                <CheckCircle2 className="h-4 w-4 shrink-0" />
                                <span>Configurações salvas com sucesso!</span>
                            </div>
                        )}

                        <div className="w-full">
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
                            >
                                Salvar
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </AppLayout>
    );
}
