import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, QrCode, Sparkles } from 'lucide-react';

interface AsaasConfigCardProps {
    store: {
        legal_name?: string;
        trade_name?: string;
        email?: string;
        document_number?: string;
        phone?: string;
        address?: string;
    };
    asaasConfig?: {
        is_active: boolean;
        asaas_account_id?: string | null;
        asaas_wallet_id?: string | null;
    } | null;
}

function getCsrfToken(): string {
    const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : '';
}

function maskCep(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    if (digits.length > 5) {
        return `${digits.slice(0, 5)}-${digits.slice(5)}`;
    }
    return digits;
}

function maskPhone(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length > 10) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length > 6) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    if (digits.length > 2) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    }
    return digits;
}

function maskCpfCnpj(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    if (digits.length <= 11) {
        return digits
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }
    return digits
        .replace(/^(\d{2})(\d)/, '$1.$2')
        .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
        .replace(/\.(\d{3})(\d)/, '.$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2');
}

export default function AsaasConfigCard({ store, asaasConfig }: AsaasConfigCardProps) {
    const [mode, setMode] = useState<'new' | 'existing'>('new');
    const [active, setActive] = useState<boolean>(Boolean(asaasConfig?.is_active));
    const [loading, setLoading] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const [subaccount, setSubaccount] = useState({
        name: store.trade_name || store.legal_name || '',
        email: store.email || '',
        cpfCnpj: maskCpfCnpj(store.document_number || ''),
        companyType: 'MEI',
        birthDate: '',
        mobilePhone: maskPhone(store.phone || ''),
        incomeValue: '5000',
        address: store.address || '',
        addressNumber: 'S/N',
        province: 'Centro',
        postalCode: '',
    });

    const [apiKey, setApiKey] = useState('');
    const isCnpj = subaccount.cpfCnpj.replace(/\D/g, '').length > 11;

    const handleCreateSubaccount = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setFeedback(null);

        try {
            const res = await fetch('/asaas/subaccount', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify(subaccount),
            });

            const data = await res.json();

            if (res.status === 409 && data.already_exists) {
                setMode('existing');
                setFeedback({
                    type: 'error',
                    text: 'CPF/CNPJ ou e-mail já cadastrado no Asaas. Cole sua Chave de API abaixo para conectar.',
                });
                return;
            }

            if (!res.ok) {
                setFeedback({ type: 'error', text: data.message || data.error || 'Erro ao criar conta Asaas.' });
                return;
            }

            setActive(true);
            setFeedback({ type: 'success', text: data.message });
        } catch {
            setFeedback({ type: 'error', text: 'Falha de comunicação ao criar conta Asaas.' });
        } finally {
            setLoading(false);
        }
    };

    const handleConnectExisting = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setFeedback(null);

        try {
            const res = await fetch('/asaas/connect', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ api_key: apiKey }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: 'error', text: data.message || data.error || 'Chave de API inválida.' });
                return;
            }

            setActive(true);
            setApiKey('');
            setFeedback({ type: 'success', text: data.message });
        } catch {
            setFeedback({ type: 'error', text: 'Falha de comunicação ao validar chave Asaas.' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                        <QrCode className="h-6 w-6" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Asaas v3 (Pix Automático)
                        </h2>
                        <p className="text-sm text-slate-500">
                            Crie sua conta em 1 clique ou conecte sua API Key existente.
                        </p>
                    </div>
                </div>
                <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold ${
                        active
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                    }`}
                >
                    {active && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {active ? 'Pix Automático Ativo' : 'Não Configurado'}
                </span>
            </div>

            {feedback && (
                <div
                    className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium ${
                        feedback.type === 'success'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-red-200 bg-red-50 text-red-800'
                    }`}
                >
                    {feedback.text}
                </div>
            )}

            <div className="mt-5 inline-flex rounded-xl bg-slate-100 p-1">
                <button
                    type="button"
                    onClick={() => setMode('new')}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                        mode === 'new'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    Não tenho conta no Asaas
                </button>
                <button
                    type="button"
                    onClick={() => setMode('existing')}
                    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                        mode === 'existing'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                    <KeyRound className="h-4 w-4 text-indigo-600" />
                    Já tenho conta no Asaas
                </button>
            </div>

            {mode === 'new' ? (
                <form onSubmit={handleCreateSubaccount} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Nome / Razão Social
                        </label>
                        <input
                            type="text"
                            required
                            value={subaccount.name}
                            onChange={(e) => setSubaccount({ ...subaccount, name: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            E-mail da Conta
                        </label>
                        <input
                            type="email"
                            required
                            value={subaccount.email}
                            onChange={(e) => setSubaccount({ ...subaccount, email: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            CPF ou CNPJ
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="00.000.000/0000-00"
                            value={subaccount.cpfCnpj}
                            onChange={(e) => setSubaccount({ ...subaccount, cpfCnpj: maskCpfCnpj(e.target.value) })}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    {isCnpj ? (
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                Tipo de Empresa
                            </label>
                            <select
                                value={subaccount.companyType}
                                onChange={(e) => setSubaccount({ ...subaccount, companyType: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            >
                                <option value="MEI">MEI (Microempreendedor Individual)</option>
                                <option value="LIMITED">LTDA / Sociedade Limitada</option>
                                <option value="INDIVIDUAL">Empresário Individual</option>
                                <option value="ASSOCIATION">Associação / Sem Fins Lucrativos</option>
                            </select>
                        </div>
                    ) : (
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                Data de Nascimento
                            </label>
                            <input
                                type="date"
                                required
                                value={subaccount.birthDate}
                                onChange={(e) => setSubaccount({ ...subaccount, birthDate: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                        </div>
                    )}

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Celular / WhatsApp
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="(00) 00000-0000"
                            value={subaccount.mobilePhone}
                            onChange={(e) => setSubaccount({ ...subaccount, mobilePhone: maskPhone(e.target.value) })}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            CEP
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="00000-000"
                            value={subaccount.postalCode}
                            onChange={(e) => setSubaccount({ ...subaccount, postalCode: maskCep(e.target.value) })}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                            Endereço
                        </label>
                        <input
                            type="text"
                            required
                            value={subaccount.address}
                            onChange={(e) => setSubaccount({ ...subaccount, address: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                Número
                            </label>
                            <input
                                type="text"
                                required
                                value={subaccount.addressNumber}
                                onChange={(e) => setSubaccount({ ...subaccount, addressNumber: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                        </div>
                        <div>
                            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                Bairro
                            </label>
                            <input
                                type="text"
                                required
                                value={subaccount.province}
                                onChange={(e) => setSubaccount({ ...subaccount, province: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            />
                        </div>
                    </div>

                    <div className="pt-2 md:col-span-2">
                        <button
                            type="submit"
                            disabled={loading}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <Sparkles className="h-4 w-4" />
                            {loading ? 'Criando conta e ativando Pix...' : 'Ativar Pix em 1 Clique'}
                        </button>
                    </div>
                </form>
            ) : (
                <form onSubmit={handleConnectExisting} className="mt-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-700">
                            Chave de API do Asaas
                        </label>
                        <a
                            href="https://www.asaas.com/customerConfigIntegrations/index"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                        >
                            Obter Chave de API no Asaas
                            <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                    </div>
                    <input
                        type="password"
                        required
                        placeholder="$aact_..."
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <KeyRound className="h-4 w-4" />
                        {loading ? 'Validando e registrando webhook...' : 'Conectar Conta Asaas'}
                    </button>
                </form>
            )}
        </div>
    );
}
