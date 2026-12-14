import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/components/AppLayout';
import { ExternalLink, QrCode, RefreshCw } from 'lucide-react';

interface PointTerminal {
    id: string;
    name: string;
    operating_mode?: string;
}

type PointTerminalAssignments = Record<'pdv' | 'delivery' | 'salao', string>;

interface PaymentConfig {
    is_active: boolean;
    can_auto_charge: boolean;
    pix_enabled: boolean;
    debit_enabled: boolean;
    credit_enabled: boolean;
    cash_enabled: boolean;
    digital_menu_auto_charge: boolean;
    credit_min_amount: number;
    credit_max_installments: number;
    credit_interest_percent: number;
    point_terminal_assignments?: Partial<PointTerminalAssignments> | null;
}

interface PaymentSettings {
    pix_enabled: boolean;
    debit_enabled: boolean;
    credit_enabled: boolean;
    cash_enabled: boolean;
    digital_menu_auto_charge: boolean;
    credit_min_amount: number;
    credit_max_installments: number;
    credit_interest_percent: number;
}

const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-all focus:border-blue-600 focus:bg-white focus:ring-4 focus:ring-blue-600/10';

export default function PaymentsSettings({
    mpConfig,
    pointTerminals: initialPointTerminals,
    pointTerminalAssignments,
    pointTerminalNotice,
}: {
    mpConfig: PaymentConfig | null;
    pointTerminals: PointTerminal[];
    pointTerminalAssignments: Partial<PointTerminalAssignments>;
    pointTerminalNotice: string | null;
}) {
    const [pointTerminals, setPointTerminals] = useState(initialPointTerminals);
    const [terminalAssignments, setTerminalAssignments] = useState<PointTerminalAssignments>({
        pdv: pointTerminalAssignments.pdv ?? '',
        delivery: pointTerminalAssignments.delivery ?? '',
        salao: pointTerminalAssignments.salao ?? '',
    });
    const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>({
        pix_enabled: mpConfig?.pix_enabled ?? true,
        debit_enabled: mpConfig?.debit_enabled ?? false,
        credit_enabled: mpConfig?.credit_enabled ?? false,
        cash_enabled: mpConfig?.cash_enabled ?? true,
        digital_menu_auto_charge: mpConfig?.digital_menu_auto_charge ?? false,
        credit_min_amount: mpConfig?.credit_min_amount ?? 5,
        credit_max_installments: mpConfig?.credit_max_installments ?? 1,
        credit_interest_percent: mpConfig?.credit_interest_percent ?? 0,
    });
    const [saving, setSaving] = useState(false);

    const updateSetting = <K extends keyof PaymentSettings>(key: K, value: PaymentSettings[K]) => {
        setPaymentSettings((current) => ({ ...current, [key]: value }));
    };

    const savePaymentSettings = async () => {
        const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
        setSaving(true);

        try {
            const response = await fetch('/configuracoes/pagamentos', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': token || '',
                },
                body: JSON.stringify({
                    ...paymentSettings,
                    point_terminal_assignments: terminalAssignments,
                }),
            });
            if (!response.ok) {
                throw new Error('Não foi possível salvar. Verifique os dados e tente novamente.');
            }

            window.dispatchEvent(new Event('coelhopdv:saved'));
        } catch {
            window.dispatchEvent(new CustomEvent('coelhopdv:error', { detail: 'Não foi possível salvar. Verifique os dados e tente novamente.' }));
        } finally {
            setSaving(false);
        }
    };

    const connectMercadoPago = () => window.location.assign('/mercadopago/connect');

    const refreshTerminals = async () => {
        try {
            const response = await fetch('/configuracoes/pagamentos/terminais', {
                headers: { Accept: 'application/json' },
            });
            const result = await response.json();
            if (!response.ok) throw new Error();
            setPointTerminals(result.terminals ?? []);
        } catch {
            window.dispatchEvent(new CustomEvent('coelhopdv:error', { detail: 'Não foi possível atualizar as maquininhas. Reconecte o Mercado Pago e tente novamente.' }));
        }
    };

    return (
        <AppLayout title="Formas de Pagamento">
            <Head title="Formas de Pagamento" />

            <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4">
                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5" aria-labelledby="payment-provider-title">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <img
                                src="/images/icons_banks/mercadopago.png"
                                alt="Mercado Pago"
                                className="h-10 w-14 rounded-lg border border-slate-100 bg-white p-1 object-contain"
                            />
                            <h2 id="payment-provider-title" className="text-base font-extrabold text-slate-900">Recebimentos</h2>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={connectMercadoPago}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-bold text-sky-800 transition hover:bg-sky-100"
                    >
                        {mpConfig?.is_active ? 'Reconectar Mercado Pago' : 'Conectar Mercado Pago'}
                        <ExternalLink className="h-4 w-4" />
                    </button>

                    <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="font-bold text-slate-900">Maquininhas</h3>
                                <p className="text-sm text-slate-500">Escolha qual maquininha usar em cada atendimento.</p>
                            </div>
                            <button type="button" onClick={refreshTerminals} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50">
                                <RefreshCw className="h-3.5 w-3.5" /> Atualizar lista
                            </button>
                        </div>

                        {pointTerminalNotice && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{pointTerminalNotice}</p>}
                        <div className="grid gap-3 sm:grid-cols-3">
                            {([
                                ['pdv', 'PDV'],
                                ['delivery', 'Delivery manual'],
                                ['salao', 'Fechamento de mesas'],
                            ] as const).map(([channel, label]) => (
                                <label key={channel} className="space-y-1.5 text-xs font-semibold text-slate-600">
                                    {label}
                                    <select
                                        value={terminalAssignments[channel]}
                                        disabled={!mpConfig?.is_active}
                                        onChange={(event) => setTerminalAssignments((current) => ({ ...current, [channel]: event.target.value }))}
                                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-100 disabled:bg-slate-100"
                                    >
                                        <option value="">Não usar maquininha</option>
                                        {terminalAssignments[channel] && !pointTerminals.some((terminal) => terminal.id === terminalAssignments[channel]) && (
                                            <option value={terminalAssignments[channel]}>Maquininha indisponível</option>
                                        )}
                                        {pointTerminals.map((terminal, index) => (
                                            <option key={terminal.id} value={terminal.id}>{terminal.name || `Maquininha ${index + 1}`}</option>
                                        ))}
                                    </select>
                                </label>
                            ))}
                        </div>
                        {pointTerminals.length === 0 && !pointTerminalNotice && (
                            <p className="text-xs text-slate-500">Nenhuma maquininha pronta para integração foi encontrada nesta conta.</p>
                        )}
                    </div>
                </section>

                <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                            <QrCode className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="font-bold text-slate-900">Opções no checkout</h2>
                            <p className="text-sm text-slate-500">Defina as formas disponíveis para os pedidos do cardápio.</p>
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800">
                            <input type="checkbox" checked={paymentSettings.pix_enabled} onChange={(event) => updateSetting('pix_enabled', event.target.checked)} />
                            PIX automático
                        </label>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800">
                            <input type="checkbox" checked={paymentSettings.debit_enabled} onChange={(event) => updateSetting('debit_enabled', event.target.checked)} />
                            Cartão de débito {paymentSettings.digital_menu_auto_charge ? '(cobrado agora)' : '(pago na entrega)'}
                        </label>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800">
                            <input type="checkbox" checked={paymentSettings.credit_enabled} onChange={(event) => updateSetting('credit_enabled', event.target.checked)} />
                            Cartão de crédito {paymentSettings.digital_menu_auto_charge ? '(cobrado agora)' : '(pago na entrega)'}
                        </label>
                        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-800">
                            <input type="checkbox" checked={paymentSettings.cash_enabled} onChange={(event) => updateSetting('cash_enabled', event.target.checked)} />
                            Dinheiro / pagar na entrega
                        </label>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold text-slate-800">
                            <input
                                type="checkbox"
                                checked={paymentSettings.digital_menu_auto_charge}
                                disabled={!mpConfig?.can_auto_charge && !paymentSettings.digital_menu_auto_charge}
                                onChange={(event) => updateSetting('digital_menu_auto_charge', event.target.checked)}
                            />
                            <span>Cobrar cartões automaticamente no pedido pelo Mercado Pago</span>
                        </label>
                        <p className="ml-7 mt-2 text-xs leading-5 text-slate-600">
                            {mpConfig?.can_auto_charge
                                ? 'Quando ativado, débito e crédito são cobrados no pedido. Quando desativado, o pagamento é combinado na entrega.'
                                : 'Conecte o Mercado Pago para habilitar a cobrança de cartões no pedido.'}
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <label className="space-y-1 text-xs font-semibold text-slate-600">
                            Valor mínimo para pagamento com cartão (R$)
                            <input type="number" min="1" step="0.01" className={inputClass} value={paymentSettings.credit_min_amount} onChange={(event) => updateSetting('credit_min_amount', Number(event.target.value))} />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-slate-600">
                            Máximo de parcelas no crédito
                            <input type="number" min="1" max="24" className={inputClass} value={paymentSettings.credit_max_installments} onChange={(event) => updateSetting('credit_max_installments', Number(event.target.value))} />
                        </label>
                        <label className="space-y-1 text-xs font-semibold text-slate-600">
                            Acréscimo por parcela adicional (%)
                            <input type="number" min="0" max="100" step="0.01" className={inputClass} value={paymentSettings.credit_interest_percent} onChange={(event) => updateSetting('credit_interest_percent', Number(event.target.value))} />
                        </label>
                    </div>
                    <p className="text-xs leading-5 text-slate-500">A primeira parcela é sem acréscimo; o percentual é aplicado ao total por cada parcela além da primeira.</p>
                    <div>
                        <button type="button" onClick={savePaymentSettings} disabled={saving} className="w-full rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">
                            Salvar
                        </button>
                    </div>
                </section>
            </div>
        </AppLayout>
    );
}
