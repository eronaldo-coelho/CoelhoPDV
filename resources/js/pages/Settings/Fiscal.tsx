import React, { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import {
    Upload,
    ShieldAlert,
    CreditCard,
    Settings,
    AlertCircle,
    CheckCircle2,
    AlertTriangle,
} from 'lucide-react';

interface FiscalConfig {
    cnpj?: string | null;
    ie?: string | null;
    crt?: number;
    uf?: string | null;
    municipio_code?: string | null;
    issuer_street?: string | null;
    issuer_number?: string | null;
    issuer_complement?: string | null;
    issuer_neighborhood?: string | null;
    issuer_city?: string | null;
    issuer_postal_code?: string | null;
    environment?: string | null;
    certificate_path?: string | null;
    certificate_expires_at?: string | null;
    csc?: string | null;
    csc_id?: string | null;
    nfe_serie?: number;
    last_nfe_number?: number;
    default_cfop?: string | null;
    default_origem?: string | null;
    default_csosn_icms?: string | null;
    default_cst_icms?: string | null;
    default_cst_pis?: string | null;
    default_cst_cofins?: string | null;
    default_aliquota_icms?: number;
    default_aliquota_pis?: number;
    default_aliquota_cofins?: number;
}

interface PageProps {
    store: unknown;
    config: FiscalConfig | null;
    certificateConfigured: boolean;
}

function formatCnpj(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    if (digits.length <= 2) return digits;
    if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
    if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
    if (digits.length <= 12) {
        return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
    }
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

function formatCep(value: string): string {
    const digits = value.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 5) return digits;
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

export default function SettingsFiscal({
    config,
    certificateConfigured,
}: PageProps) {
    const primary = 'var(--brand-primary)';

    const [certFile, setCertFile] = useState<File | null>(null);
    const [certPreview, setCertPreview] = useState<string | null>(null);

    const form = useForm({
        cnpj: formatCnpj(config?.cnpj || ''),
        ie: config?.ie || '',
        crt: config?.crt || 1,
        uf: config?.uf || '',
        municipio_code: config?.municipio_code || '',
        issuer_street: config?.issuer_street || '',
        issuer_number: config?.issuer_number || '',
        issuer_complement: config?.issuer_complement || '',
        issuer_neighborhood: config?.issuer_neighborhood || '',
        issuer_city: config?.issuer_city || '',
        issuer_postal_code: formatCep(config?.issuer_postal_code || ''),
        environment: config?.environment || 'homologacao',
        certificate_password: '',
        certificate_expires_at: config?.certificate_expires_at || '',
        csc: config?.csc || '',
        csc_id: config?.csc_id || '',
        nfe_serie: config?.nfe_serie ?? 1,
        last_nfe_number: config?.last_nfe_number ?? 0,
        default_cfop: config?.default_cfop || '5102',
        default_origem: config?.default_origem || '0',
        default_csosn_icms: config?.default_csosn_icms || '102',
        default_cst_icms: config?.default_cst_icms || '00',
        default_cst_pis: config?.default_cst_pis || '07',
        default_cst_cofins: config?.default_cst_cofins || '07',
        default_aliquota_icms: config?.default_aliquota_icms ?? 0,
        default_aliquota_pis: config?.default_aliquota_pis ?? 0,
        default_aliquota_cofins: config?.default_aliquota_cofins ?? 0,
    });

    const readinessChecks = useMemo(() => {
        const hasCert = Boolean(certificateConfigured || certFile);
        const hasCsc = Boolean(form.data.csc.trim() && form.data.csc_id.trim());
        const hasIbge = form.data.municipio_code.replace(/\D/g, '').length === 7;
        return { hasCert, hasCsc, hasIbge };
    }, [certificateConfigured, certFile, form.data.csc, form.data.csc_id, form.data.municipio_code]);

    const errorList = Object.values(form.errors).filter(Boolean);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            cnpj: data.cnpj.replace(/\D/g, ''),
            issuer_postal_code: data.issuer_postal_code.replace(/\D/g, ''),
            certificate: certFile,
        }));
        form.post('/configuracoes/fiscal', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.reset('certificate_password');
                setCertFile(null);
                router.reload({ only: ['config', 'certificateConfigured'] });
            },
        });
    };

    const crtOptions = [
        { value: 1, label: 'Simples Nacional' },
        { value: 3, label: 'Regime Normal' },
    ];

    return (
        <AppLayout title="Configuração Fiscal - Loja">
            <Head title="Configuração Fiscal - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                {/* Alerta de Produção sem pré-requisitos */}
                {form.data.environment === 'producao' &&
                    (!readinessChecks.hasCert || !readinessChecks.hasCsc || !readinessChecks.hasIbge) && (
                        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="text-xs sm:text-sm text-amber-900 space-y-1">
                                <p className="font-bold">
                                    Atenção: Ambiente em Produção com pendências fiscais
                                </p>
                                <p>
                                    Para emitir NFC-e em produção sem rejeição na SEFAZ, verifique certificado A1, CSC/ID do CSC e código IBGE do município.
                                </p>
                            </div>
                        </div>
                    )}

                {/* Resumo de Erros */}
                {errorList.length > 0 && (
                    <div
                        role="alert"
                        className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3"
                    >
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-xs sm:text-sm text-rose-800 space-y-1 font-medium">
                            {errorList.map((err, i) => (
                                <p key={i}>{err}</p>
                            ))}
                        </div>
                    </div>
                )}

                <form
                    onSubmit={submit}
                    className="space-y-6 bg-white p-5 sm:p-6 rounded-2xl shadow-xs border border-slate-200/90"
                >
                    {/* Dados da Loja e Ambiente */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        <div className="col-span-1 md:col-span-2 lg:col-span-3">
                            <label
                                htmlFor="fiscal-cnpj"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                CNPJ <span className="text-rose-500">*</span>
                            </label>
                            <input
                                id="fiscal-cnpj"
                                required
                                inputMode="numeric"
                                maxLength={18}
                                value={form.data.cnpj}
                                onChange={(e) => form.setData('cnpj', formatCnpj(e.target.value))}
                                className={`${inputClass} font-mono tabular-nums`}
                                placeholder="00.000.000/0000-00"
                            />
                            {form.errors.cnpj && (
                                <p className="mt-1 text-xs text-rose-600 font-semibold">
                                    {form.errors.cnpj}
                                </p>
                            )}
                        </div>

                        <div className="col-span-1 md:col-span-2 lg:col-span-2">
                            <label
                                htmlFor="fiscal-ie"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                Inscrição Estadual (IE) <span className="text-rose-500">*</span>
                            </label>
                            <input
                                id="fiscal-ie"
                                required
                                value={form.data.ie}
                                onChange={(e) => form.setData('ie', e.target.value)}
                                className={`${inputClass} font-mono tabular-nums`}
                                placeholder="Isento ou número da IE"
                            />
                            {form.errors.ie && (
                                <p className="mt-1 text-xs text-rose-600 font-semibold">
                                    {form.errors.ie}
                                </p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="fiscal-crt"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                Regime Tributário (CRT) <span className="text-rose-500">*</span>
                            </label>
                            <select
                                id="fiscal-crt"
                                value={form.data.crt}
                                onChange={(e) => form.setData('crt', Number(e.target.value))}
                                className={`${inputClass} bg-white`}
                            >
                                {crtOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="fiscal-uf"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                UF <span className="text-rose-500">*</span>
                            </label>
                            <input
                                id="fiscal-uf"
                                required
                                maxLength={2}
                                value={form.data.uf}
                                onChange={(e) => form.setData('uf', e.target.value.toUpperCase())}
                                className={`${inputClass} uppercase font-mono`}
                                placeholder="PE"
                            />
                            {form.errors.uf && (
                                <p className="mt-1 text-xs text-rose-600 font-semibold">
                                    {form.errors.uf}
                                </p>
                            )}
                        </div>

                        <div className="col-span-1 md:col-span-1 lg:col-span-2">
                            <label
                                htmlFor="fiscal-env"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                Ambiente SEFAZ
                            </label>
                            <select
                                id="fiscal-env"
                                value={form.data.environment}
                                onChange={(e) => form.setData('environment', e.target.value)}
                                className={`${inputClass} bg-white`}
                            >
                                <option value="homologacao">Homologação (Testes)</option>
                                <option value="producao">Produção (Validade fiscal)</option>
                            </select>
                            <p className="text-xs text-slate-500 mt-1">
                                Use homologação para testar sem valor fiscal na SEFAZ.
                            </p>
                        </div>

                        <div className="col-span-1 md:col-span-2 lg:col-span-2">
                            <label
                                htmlFor="fiscal-csc"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                Código CSC
                            </label>
                            <input
                                id="fiscal-csc"
                                value={form.data.csc}
                                onChange={(e) => form.setData('csc', e.target.value)}
                                className={`${inputClass} font-mono`}
                                placeholder="Código de Segurança do Contribuinte"
                            />
                            <p className="text-xs text-slate-500 mt-1">
                                Obrigatório para gerar o QR Code da NFC-e no portal da SEFAZ.
                            </p>
                        </div>

                        <div>
                            <label
                                htmlFor="fiscal-csc-id"
                                className="mb-1 block text-xs font-bold text-slate-700"
                            >
                                ID do CSC
                            </label>
                            <input
                                id="fiscal-csc-id"
                                value={form.data.csc_id}
                                onChange={(e) => form.setData('csc_id', e.target.value)}
                                className={`${inputClass} font-mono tabular-nums`}
                                placeholder="Ex: 000001"
                            />
                        </div>
                    </div>

                    {/* Endereço Fiscal */}
                    <div className="border-t border-slate-200/80 pt-6">
                        <h2 className="mb-1 text-sm font-extrabold uppercase tracking-wider text-slate-800">
                            Endereço Fiscal do Emitente
                        </h2>
                        <p className="mb-4 text-xs text-slate-500">
                            Informe o endereço cadastrado na SEFAZ e o código IBGE de 7 dígitos do município.
                        </p>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            <div className="lg:col-span-2">
                                <label
                                    htmlFor="fiscal-street"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Logradouro
                                </label>
                                <input
                                    id="fiscal-street"
                                    value={form.data.issuer_street}
                                    onChange={(e) => form.setData('issuer_street', e.target.value)}
                                    className={inputClass}
                                />
                                {form.errors.issuer_street && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.issuer_street}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-number"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Número
                                </label>
                                <input
                                    id="fiscal-number"
                                    value={form.data.issuer_number}
                                    onChange={(e) => form.setData('issuer_number', e.target.value)}
                                    className={`${inputClass} tabular-nums`}
                                />
                                {form.errors.issuer_number && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.issuer_number}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-complement"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Complemento
                                </label>
                                <input
                                    id="fiscal-complement"
                                    value={form.data.issuer_complement}
                                    onChange={(e) => form.setData('issuer_complement', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-neighborhood"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Bairro
                                </label>
                                <input
                                    id="fiscal-neighborhood"
                                    value={form.data.issuer_neighborhood}
                                    onChange={(e) => form.setData('issuer_neighborhood', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-city"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Município
                                </label>
                                <input
                                    id="fiscal-city"
                                    value={form.data.issuer_city}
                                    onChange={(e) => form.setData('issuer_city', e.target.value)}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-ibge"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Código IBGE do Município
                                </label>
                                <input
                                    id="fiscal-ibge"
                                    inputMode="numeric"
                                    maxLength={7}
                                    value={form.data.municipio_code}
                                    onChange={(e) =>
                                        form.setData(
                                            'municipio_code',
                                            e.target.value.replace(/\D/g, '').slice(0, 7)
                                        )
                                    }
                                    className={`${inputClass} font-mono tabular-nums`}
                                    placeholder="7 dígitos"
                                />
                                {form.errors.municipio_code && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.municipio_code}
                                    </p>
                                )}
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-cep"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    CEP
                                </label>
                                <input
                                    id="fiscal-cep"
                                    inputMode="numeric"
                                    maxLength={9}
                                    value={form.data.issuer_postal_code}
                                    onChange={(e) =>
                                        form.setData(
                                            'issuer_postal_code',
                                            formatCep(e.target.value)
                                        )
                                    }
                                    className={`${inputClass} font-mono tabular-nums`}
                                    placeholder="00000-000"
                                />
                                {form.errors.issuer_postal_code && (
                                    <p className="mt-1 text-xs text-rose-600 font-semibold">
                                        {form.errors.issuer_postal_code}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Certificado Digital A1 */}
                    <div className="border-t border-slate-200/80 pt-6">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 text-slate-500" />
                            <span>Certificado Digital A1 (.pfx)</span>
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-4">
                            Cada loja deve possuir seu próprio certificado A1. O arquivo é armazenado no servidor e a senha é protegida.
                        </p>

                        <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 transition-colors">
                                <Upload className="h-4 w-4 text-slate-600" />
                                <span>Selecionar .pfx / .p12</span>
                                <input
                                    type="file"
                                    accept=".pfx,.p12"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0] || null;
                                        setCertFile(file);
                                        setCertPreview(file ? file.name : null);
                                    }}
                                />
                            </label>
                            {certPreview && (
                                <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-lg">
                                    {certPreview}
                                </span>
                            )}
                        </div>

                        <p
                            role="status"
                            className={`mt-2.5 text-xs font-semibold inline-flex items-center gap-1.5 ${
                                readinessChecks.hasCert ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                        >
                            {readinessChecks.hasCert ? (
                                <>
                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                    <span>
                                        {certFile
                                            ? 'Novo certificado selecionado (salve para aplicar).'
                                            : 'Certificado salvo e localizado no servidor.'}
                                    </span>
                                </>
                            ) : (
                                <>
                                    <AlertTriangle className="w-4 h-4 shrink-0" />
                                    <span>
                                        Nenhum certificado A1 localizado. Selecione o arquivo e salve a configuração.
                                    </span>
                                </>
                            )}
                        </p>

                        {form.errors.certificate && (
                            <p role="alert" className="mt-1 text-xs text-rose-600 font-semibold">
                                {form.errors.certificate}
                            </p>
                        )}

                        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="fiscal-cert-password"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Senha do Certificado
                                </label>
                                <input
                                    id="fiscal-cert-password"
                                    type="password"
                                    value={form.data.certificate_password}
                                    onChange={(e) =>
                                        form.setData('certificate_password', e.target.value)
                                    }
                                    placeholder={
                                        certificateConfigured
                                            ? '•••••••• (preencha apenas se alterar)'
                                            : 'Digite a senha do .pfx'
                                    }
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-cert-expires"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Validade do Certificado
                                </label>
                                <input
                                    id="fiscal-cert-expires"
                                    type="date"
                                    value={form.data.certificate_expires_at}
                                    onChange={(e) =>
                                        form.setData('certificate_expires_at', e.target.value)
                                    }
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Numeração NFC-e */}
                    <div className="border-t border-slate-200/80 pt-6">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 mb-1">
                            Numeração NFC-e (Modelo 65)
                        </h2>
                        <p className="text-xs text-slate-500 mb-4">
                            Defina a série e o último número emitido caso já emita notas em outro sistema.
                        </p>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="fiscal-serie"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Série NFC-e
                                </label>
                                <input
                                    id="fiscal-serie"
                                    type="number"
                                    min={1}
                                    value={form.data.nfe_serie}
                                    onChange={(e) =>
                                        form.setData('nfe_serie', Number(e.target.value) || 1)
                                    }
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-last-number"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Último Número Emitido
                                </label>
                                <input
                                    id="fiscal-last-number"
                                    type="number"
                                    min={0}
                                    value={form.data.last_nfe_number}
                                    onChange={(e) =>
                                        form.setData(
                                            'last_nfe_number',
                                            Number(e.target.value) || 0
                                        )
                                    }
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Regra Fiscal Padrão */}
                    <div className="border-t border-slate-200/80 pt-6">
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800 mb-1">
                            Regra Fiscal Padrão dos Produtos
                        </h2>
                        <p className="text-xs text-slate-500 mb-4">
                            Valores herdados por novos produtos; você pode ajustar códigos específicos como NCM no cadastro do item.
                        </p>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div>
                                <label
                                    htmlFor="fiscal-cfop"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    CFOP Padrão
                                </label>
                                <input
                                    id="fiscal-cfop"
                                    value={form.data.default_cfop}
                                    onChange={(e) => form.setData('default_cfop', e.target.value)}
                                    placeholder="5102"
                                    maxLength={10}
                                    className={`${inputClass} font-mono tabular-nums`}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-origem"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Origem da Mercadoria
                                </label>
                                <select
                                    id="fiscal-origem"
                                    value={form.data.default_origem}
                                    onChange={(e) => form.setData('default_origem', e.target.value)}
                                    className={`${inputClass} bg-white`}
                                >
                                    <option value="0">0 - Nacional</option>
                                    <option value="1">1 - Estrangeira (Importação direta)</option>
                                    <option value="2">
                                        2 - Estrangeira (Adquirida no mercado interno)
                                    </option>
                                </select>
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-icms-code"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    {form.data.crt === 1 ? 'CSOSN ICMS Padrão' : 'CST ICMS Padrão'}
                                </label>
                                {form.data.crt === 1 ? (
                                    <input
                                        id="fiscal-icms-code"
                                        value={form.data.default_csosn_icms}
                                        onChange={(e) =>
                                            form.setData('default_csosn_icms', e.target.value)
                                        }
                                        placeholder="102"
                                        maxLength={5}
                                        className={`${inputClass} font-mono tabular-nums`}
                                    />
                                ) : (
                                    <input
                                        id="fiscal-icms-code"
                                        value={form.data.default_cst_icms}
                                        onChange={(e) =>
                                            form.setData('default_cst_icms', e.target.value)
                                        }
                                        placeholder="00"
                                        maxLength={5}
                                        className={`${inputClass} font-mono tabular-nums`}
                                    />
                                )}
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-aliq-icms"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Alíquota ICMS (%)
                                </label>
                                <input
                                    id="fiscal-aliq-icms"
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    max={100}
                                    value={form.data.default_aliquota_icms}
                                    onChange={(e) =>
                                        form.setData(
                                            'default_aliquota_icms',
                                            Number(e.target.value) || 0
                                        )
                                    }
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-cst-pis"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    CST PIS Padrão
                                </label>
                                <input
                                    id="fiscal-cst-pis"
                                    value={form.data.default_cst_pis}
                                    onChange={(e) => form.setData('default_cst_pis', e.target.value)}
                                    placeholder="07"
                                    maxLength={5}
                                    className={`${inputClass} font-mono tabular-nums`}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-aliq-pis"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Alíquota PIS (%)
                                </label>
                                <input
                                    id="fiscal-aliq-pis"
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    max={100}
                                    value={form.data.default_aliquota_pis}
                                    onChange={(e) =>
                                        form.setData(
                                            'default_aliquota_pis',
                                            Number(e.target.value) || 0
                                        )
                                    }
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-cst-cofins"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    CST COFINS Padrão
                                </label>
                                <input
                                    id="fiscal-cst-cofins"
                                    value={form.data.default_cst_cofins}
                                    onChange={(e) =>
                                        form.setData('default_cst_cofins', e.target.value)
                                    }
                                    placeholder="07"
                                    maxLength={5}
                                    className={`${inputClass} font-mono tabular-nums`}
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="fiscal-aliq-cofins"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Alíquota COFINS (%)
                                </label>
                                <input
                                    id="fiscal-aliq-cofins"
                                    type="number"
                                    step="0.01"
                                    min={0}
                                    max={100}
                                    value={form.data.default_aliquota_cofins}
                                    onChange={(e) =>
                                        form.setData(
                                            'default_aliquota_cofins',
                                            Number(e.target.value) || 0
                                        )
                                    }
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Rodapé */}
                    <div className="flex w-full flex-col-reverse pt-6 border-t border-slate-200/80 gap-3">
                        <button
                            type="button"
                            onClick={() => router.reload()}
                            className="w-full px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                            Descartar alterações
                        </button>
                        <button
                            type="submit"
                            disabled={form.processing}
                            style={{ backgroundColor: primary }}
                            className="w-full px-7 py-2.5 rounded-xl text-sm font-bold text-white disabled:opacity-50 shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                        >
                            Salvar
                        </button>
                    </div>
                </form>

                {/* Guia Rápido */}
                <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-4 sm:p-5">
                    <h3 className="text-sm font-extrabold text-amber-900 flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-amber-700 shrink-0" />
                        <span>Como funciona a emissão de NFC-e</span>
                    </h3>
                    <ul className="text-xs sm:text-sm text-amber-800 mt-2.5 space-y-1.5 list-disc pl-5">
                        <li>Cadastre CNPJ, IE, UF, código IBGE do município e regime tributário da loja.</li>
                        <li>Envie o certificado digital A1 (.pfx) e informe a senha e validade.</li>
                        <li>Cadastre o CSC e o ID do CSC gerados no portal da SEFAZ para o QR Code.</li>
                        <li>Defina as regras fiscais padrão aqui e ajuste NCM ou tributos específicos no produto.</li>
                        <li>Na finalização da venda no PDV, selecione Cupom Fiscal para emitir NFC-e modelo 65.</li>
                    </ul>
                </div>
            </div>
        </AppLayout>
    );
}