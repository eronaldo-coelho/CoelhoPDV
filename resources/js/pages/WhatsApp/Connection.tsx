import React, { useEffect, useState } from 'react';
import AppLayout from '../../components/AppLayout';
import {
    CheckCircle2,
    Loader2,
    MessageCircle,
    QrCode,
    RefreshCw,
    Smartphone,
    Unplug,
    WifiOff,
} from 'lucide-react';

interface ConnectionState {
    status: 'connected' | 'connecting' | 'disconnected';
    qr: string | null;
    phone: string | null;
    service_online: boolean;
}

interface ConnectionProps {
    initialConnection: ConnectionState;
}

function getCsrfToken(): string {
    const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
    if (match) {
        return decodeURIComponent(match[1]);
    }
    const meta = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    return meta ?? '';
}

function formatBrazilianPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    const nationalNumber = digits.startsWith('55') && digits.length >= 12
        ? digits.slice(2)
        : digits;

    if (nationalNumber.length === 11) {
        return nationalNumber.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
    }

    if (nationalNumber.length === 10) {
        return nationalNumber.replace(/^(\d{2})(\d{4})(\d{4})$/, '($1) $2-$3');
    }

    return nationalNumber;
}

export default function WhatsAppConnection({ initialConnection }: ConnectionProps) {
    const [connection, setConnection] = useState<ConnectionState>(initialConnection);
    const [loadingAction, setLoadingAction] = useState<'refresh' | 'disconnect' | null>(null);

    const fetchStatus = async () => {
        try {
            const response = await fetch('/whatsapp/status', {
                headers: { Accept: 'application/json' },
            });
            if (response.ok) {
                const data = (await response.json()) as ConnectionState;
                setConnection(data);
            }
        } catch {
            // Ignore transient network errors during polling
        }
    };

    useEffect(() => {
        const intervalMs = connection.status === 'connected' ? 10000 : 3000;
        const timer = setInterval(fetchStatus, intervalMs);
        return () => clearInterval(timer);
    }, [connection.status]);

    const handleRefreshQr = async () => {
        setLoadingAction('refresh');
        try {
            const response = await fetch('/whatsapp/refresh-qr', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': getCsrfToken(),
                },
            });
            if (response.ok) {
                const data = (await response.json()) as ConnectionState;
                setConnection(data);
            }
        } finally {
            setLoadingAction(null);
        }
    };

    const handleDisconnect = async () => {
        setLoadingAction('disconnect');
        try {
            const response = await fetch('/whatsapp/disconnect', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-XSRF-TOKEN': getCsrfToken(),
                },
            });
            if (response.ok) {
                const data = (await response.json()) as ConnectionState;
                setConnection(data);
            }
        } finally {
            setLoadingAction(null);
        }
    };

    const isConnected = connection.status === 'connected';
    const isConnecting = connection.status === 'connecting';

    return (
        <AppLayout title="Whatsapp - Conexão">
            <div className="flex w-full min-h-0 flex-1 flex-col gap-6">
                <div className="flex-1 flex flex-col justify-between bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-100">
                        <div>
                            {isConnected ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    <CheckCircle2 className="w-4 h-4" />
                                    Conectado
                                </span>
                            ) : isConnecting ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Aguardando leitura
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    <WifiOff className="w-4 h-4" />
                                    Desconectado
                                </span>
                            )}
                        </div>
                    </div>

                    {!connection.service_online && (
                        <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
                            O serviço do WhatsApp (Baileys) está offline no momento. Certifique-se de que o servidor Node.js está em execução.
                        </div>
                    )}

                    <div className="mt-6 flex-1 flex flex-col items-center justify-center py-6">
                        {isConnected ? (
                            <div className="text-center space-y-3">
                                <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                                    <Smartphone className="w-8 h-8" />
                                </div>
                                <h2 className="text-lg font-semibold text-slate-900">WhatsApp conectado com sucesso!</h2>
                                {connection.phone && (
                                    <p className="text-sm text-slate-600">
                                        Número conectado: <span className="font-mono font-semibold">{formatBrazilianPhone(connection.phone)}</span>
                                    </p>
                                )}
                                <p className="text-xs sm:text-sm text-slate-500 max-w-xl">
                                    Sempre que o status de um pedido no Delivery for alterado, o cliente receberá uma mensagem automática no WhatsApp.
                                </p>
                            </div>
                        ) : connection.qr ? (
                            <div className="text-center space-y-4">
                                <div className="p-4 bg-white rounded-2xl border-2 border-slate-200 inline-block shadow-sm">
                                    <img
                                        src={connection.qr}
                                        alt="QR Code do WhatsApp"
                                        className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-medium text-slate-800">
                                        Escaneie o QR Code com o seu WhatsApp
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Abra o WhatsApp no celular &rarr; Aparelhos conectados &rarr; Conectar um aparelho.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center space-y-3 py-8">
                                <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                    <QrCode className="w-8 h-8" />
                                </div>
                                <p className="text-sm font-medium text-slate-700">
                                    {connection.service_online
                                        ? 'Gerando QR Code...'
                                        : 'Não foi possível carregar o QR Code.'}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3">
                        {!isConnected && (
                            <button
                                type="button"
                                onClick={handleRefreshQr}
                                disabled={loadingAction !== null}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                                <RefreshCw className={`w-4 h-4 ${loadingAction === 'refresh' ? 'animate-spin' : ''}`} />
                                Atualizar QR Code
                            </button>
                        )}

                        {(isConnected || isConnecting) && (
                            <button
                                type="button"
                                onClick={handleDisconnect}
                                disabled={loadingAction !== null}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                                <Unplug className="w-4 h-4" />
                                Desconectar
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
