import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import qz from '../../vendor/qz-tray';
import AppLayout from '../../components/AppLayout';
import {
    Printer,
    Download,
    Save,
    Search,
    AlertTriangle,
    LayoutGrid,
    CheckCircle2,
    CircleHelp,
} from 'lucide-react';

interface PrinterConfigData {
    id?: number;
    pdv_printer?: string | null;
    delivery_printer?: string | null;
    kitchen_printer?: string | null;
    paper_width?: string | null;
    certificate_configured?: boolean;
    certificate: File | null;
    private_key: File | null;
}

interface AvailablePrinter {
    value: string;
    label: string;
}

type PrinterField = 'pdv_printer' | 'delivery_printer' | 'kitchen_printer';

const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all';

const waitForQz = <T,>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string): Promise<T> => {
    let timer: number | undefined;

    const timeout = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error(timeoutMessage)), timeoutMs);
    });

    return Promise.race([promise, timeout]).finally(() => {
        if (timer !== undefined) window.clearTimeout(timer);
    });
};

export default function PrinterSettings({
    store,
    config,
}: {
    store: {
        id: number;
        display_name: string;
        trade_name?: string | null;
        document_number?: string | null;
    };
    config?: PrinterConfigData;
}) {
    const [availablePrinters, setAvailablePrinters] = useState<AvailablePrinter[]>([]);
    const [detecting, setDetecting] = useState(false);
    const [connectionError, setConnectionError] = useState<string | null>(null);
    const [hasScanned, setHasScanned] = useState(false);

    const { data, setData, post, processing, errors } = useForm<PrinterConfigData>({
        pdv_printer: config?.pdv_printer ?? '',
        delivery_printer: config?.delivery_printer ?? '',
        kitchen_printer: config?.kitchen_printer ?? '',
        paper_width: config?.paper_width ?? '80mm',
        certificate: null,
        private_key: null,
    });

    const errorList = Object.values(errors).filter(Boolean);

    const handleDetectPrinters = async () => {
        setDetecting(true);
        setConnectionError(null);
        setHasScanned(false);
        let connectionEndpoint: string | null = null;

        try {
            if (!config?.certificate_configured) {
                throw new Error('Envie e salve o certificado e a chave privada correspondentes antes de buscar impressoras.');
            }

            qz.security.setCertificatePromise((resolve, reject) => {
                fetch('/api/qz/certificate', {
                    credentials: 'same-origin',
                    cache: 'no-store',
                })
                    .then((response) => {
                        if (!response.ok) {
                            throw new Error(`Não foi possível carregar o certificado salvo (HTTP ${response.status}).`);
                        }
                        return response.text();
                    })
                    .then((certificate) => {
                        const normalizedCertificate = certificate.trim();
                        if (!normalizedCertificate.includes('BEGIN CERTIFICATE')) {
                            reject(new Error('O certificado salvo não contém um certificado PEM válido.'));
                            return;
                        }
                        resolve(normalizedCertificate);
                    })
                    .catch(reject);
            }, { rejectOnFailure: true });
            qz.security.setSignatureAlgorithm('SHA512');
            qz.security.setSignaturePromise((request) => (resolve, reject) => {
                const csrfToken = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;

                fetch('/api/qz/sign', {
                    method: 'POST',
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'text/plain',
                        ...(csrfToken ? { 'X-CSRF-TOKEN': csrfToken } : {}),
                    },
                    body: JSON.stringify({ request }),
                })
                    .then((response) => {
                        if (!response.ok) {
                            throw new Error(`Não foi possível assinar a solicitação local (HTTP ${response.status}).`);
                        }
                        return response.text();
                    })
                    .then((signature) => {
                        const normalizedSignature = signature.trim();
                        if (!normalizedSignature) {
                            reject(new Error('O servidor retornou uma assinatura vazia.'));
                            return;
                        }
                        resolve(normalizedSignature);
                    })
                    .catch(reject);
            });

            if (!qz.websocket.isActive()) {
                try {
                    await waitForQz(qz.websocket.connect({
                        host: 'localhost',
                        usingSecure: true,
                        port: { secure: [8181], insecure: [] },
                        retries: 1,
                        delay: 1,
                    }), 12000, 'Tempo limite ao conectar na porta 8181. O QZ Tray não respondeu.');
                } catch {
                    await waitForQz(qz.websocket.connect({
                        host: ['localhost', '127.0.0.1'],
                        usingSecure: false,
                        port: { secure: [], insecure: [8182] },
                        retries: 1,
                        delay: 1,
                    }), 12000, 'Tempo limite ao reconectar na porta 8182.');
                }
            }

            const connection = qz.websocket.getConnectionInfo();
            connectionEndpoint = `${connection.host}:${connection.port}`;

            let names: string[];

            try {
                names = await waitForQz(qz.printers.find(), 15000, 'Tempo limite ao consultar a lista de impressoras no QZ Tray.');
            } catch (firstQueryError) {
                const rawFirstQueryError = firstQueryError instanceof Error
                    ? firstQueryError.message
                    : String(firstQueryError);

                try {
                    await waitForQz(
                        qz.websocket.disconnect(),
                        5000,
                        'Tempo limite ao encerrar a conexão anterior do QZ Tray.',
                    );
                } catch {
                    // Continua mesmo quando a desconexão não responde.
                }

                await waitForQz(
                    qz.websocket.connect({
                        host: ['localhost', '127.0.0.1'],
                        usingSecure: false,
                        port: { secure: [], insecure: [8182] },
                        retries: 1,
                        delay: 1,
                    }),
                    12000,
                    'Tempo limite ao reconectar na porta 8182.',
                );

                const fallbackConnection = qz.websocket.getConnectionInfo();
                connectionEndpoint = `${fallbackConnection.host}:${fallbackConnection.port}`;

                try {
                    names = await waitForQz(qz.printers.find(), 15000, 'Tempo limite ao consultar impressoras pela porta 8182.');
                } catch (fallbackQueryError) {
                    const rawFallbackError = fallbackQueryError instanceof Error
                        ? fallbackQueryError.message
                        : String(fallbackQueryError);
                    throw new Error(`Falha em 8181 (${rawFirstQueryError}) e em 8182 (${rawFallbackError})`);
                }
            }

            const printers = [...new Set(names)]
                .sort((first, second) => first.localeCompare(second, 'pt-BR'))
                .map((name) => ({ value: name, label: name }));

            setAvailablePrinters(printers);

            if (printers.length === 1) {
                setData('pdv_printer', printers[0].value);
                setData('delivery_printer', printers[0].value);
                setData('kitchen_printer', printers[0].value);
            }
        } catch (error) {
            setAvailablePrinters([]);
            const rawDetail = error instanceof Error ? error.message : String(error);
            const detail = /Range \[\d+, \d+\).*out of bounds/i.test(rawDetail)
                ? 'O QZ Tray conectou localmente, mas o módulo Java falhou internamente ao listar os drivers do Windows. Atualize/reinstale o QZ Tray, reinicie o computador e abra https://localhost:8181 para confiar no certificado local. (' + rawDetail + ')'
                : connectionEndpoint
                ? `A conexão local abriu em ${connectionEndpoint}, mas a consulta da lista falhou. Confirme a autorização local. (${rawDetail.replace(/QZ Tray/gi, 'serviço de impressão local')})`
                : /unable to establish connection with qz tray/i.test(rawDetail)
                ? 'Não houve resposta nas portas localhost 8181 (segura) nem 8182 (alternativa local). Confirme se o serviço está ouvindo nessas portas e se o navegador permite a conexão.'
                : rawDetail.replace(/QZ Tray/gi, 'serviço de impressão local');
            setConnectionError(
                `Não foi possível conectar ao serviço de impressão local em localhost. Confirme se ele está em execução, aceite a solicitação de acesso se aparecer e tente novamente. Detalhe: ${detail}`
            );
        } finally {
            setHasScanned(true);
            setDetecting(false);
        }
    };

    const selectPrinter = (field: PrinterField, value: string) => {
        setData(field, value);
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/configuracoes/impressoras', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                localStorage.setItem('coelhopdv:printer_pdv', data.pdv_printer ?? '');
                localStorage.setItem('coelhopdv:printer_delivery', data.delivery_printer ?? '');
                localStorage.setItem('coelhopdv:printer_kitchen', data.kitchen_printer ?? '');
                localStorage.setItem('coelhopdv:thermal_paper_width', data.paper_width ?? '80mm');
            },
            onError: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
        });
    };
    return (
        <AppLayout title="Impressoras Térmicas">
            <Head title="Impressoras Térmicas - CoelhoPDV" />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                {errorList.length > 0 && (
                    <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-xs sm:text-sm text-rose-800 space-y-1 font-medium">
                            {errorList.map((err, i) => (
                                <p key={i}>{err}</p>
                            ))}
                        </div>
                    </div>
                )}

                <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-4">
                    <div className="flex items-start gap-3">
                        <Printer className="w-6 h-6 text-violet-700 shrink-0 mt-0.5" />
                        <div>
                            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                Impressoras Térmicas da Loja
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                                Escolha a impressora de cada área da loja: <strong>PDV</strong>,
                                <strong>Delivery</strong> e <strong>Comanda / Mesas</strong>. A lista mostra
                                todas as impressoras disponíveis neste computador.
                            </p>
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-amber-50 p-4">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="text-sm text-amber-800 leading-relaxed">
                                <p className="font-semibold mb-1">Antes de atualizar a lista</p>
                                <p className="text-xs mb-1">
                                    Conecte as impressoras e confirme que elas estão instaladas no computador
                                    usado pelo PDV. Se aparecer uma solicitação de acesso local, confirme para
                                    continuar.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
                <form onSubmit={submit} className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                            <Download className="w-5 h-5 text-violet-700" />
                            <span>Instalar serviço de impressão</span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-500">
                            Instale o QZ Tray no computador conectado às impressoras. Depois de baixar, abra o instalador e confirme a instalação.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <a
                                href="https://qz.io/download?os=windows&arch=x86_64"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-bold text-blue-800 transition hover:bg-blue-100"
                            >
                                <Download className="w-4 h-4" />
                                Baixar para Windows
                            </a>
                            <a
                                href="https://qz.io/download?os=linux&arch=x86_64"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:bg-slate-100"
                            >
                                <Download className="w-4 h-4" />
                                Baixar para Linux
                            </a>
                        </div>
                        <p className="text-[11px] text-slate-500">
                            Downloads oficiais do QZ Tray. Por segurança, o navegador não instala programas automaticamente.
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800">
                                <Save className="w-5 h-5 text-violet-700" />
                                <span>Certificado de impressão</span>
                            </div>
                            {config?.certificate_configured && (
                                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                                    Configurado
                                </span>
                            )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-500">
                            Para impressão silenciosa, o QZ Tray precisa do par: o certificado público é apresentado ao navegador,
                            e a chave privada correspondente assina as solicitações no servidor. A chave fica criptografada no servidor
                            e nunca é enviada ao navegador.
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <label className="space-y-2">
                                <span className="block text-xs font-bold text-slate-700">Certificado público (.pem, .crt, .cer ou .txt)</span>
                                <input
                                    type="file"
                                    accept=".pem,.crt,.cer,.txt"
                                    onChange={(event) => setData('certificate', event.target.files?.[0] ?? null)}
                                    className={inputClass}
                                />
                                {data.certificate && <span className="block text-[11px] text-slate-500">Selecionado: {data.certificate.name}</span>}
                            </label>
                            <label className="space-y-2">
                                <span className="block text-xs font-bold text-slate-700">Chave privada correspondente (.pem ou .key)</span>
                                <input
                                    type="file"
                                    accept=".pem,.key"
                                    onChange={(event) => setData('private_key', event.target.files?.[0] ?? null)}
                                    className={inputClass}
                                />
                                {data.private_key && <span className="block text-[11px] text-slate-500">Selecionado: {data.private_key.name}</span>}
                            </label>
                        </div>
                        <p className="text-[11px] text-amber-700">
                            Envie os dois arquivos juntos na configuração inicial ou ao renovar o certificado. Depois de configurado,
                            não é necessário reenviá-los para buscar ou usar as impressoras.
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                            <Search className="w-5 h-5 text-violet-700" />
                            <span>Impressoras Disponíveis</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                disabled={detecting}
                                onClick={() => void handleDetectPrinters()}
                                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer border ${
                                    detecting
                                        ? 'border-slate-300 bg-slate-100 text-slate-500 cursor-not-allowed'
                                        : 'border-blue-600 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                }`}
                            >
                                {detecting ? (
                                    <>
                                        <span className="text-xs">Buscando impressoras…</span>
                                    </>
                                ) : (
                                    <>
                                        <Search className="w-4 h-4" />
                                        <span>Atualizar lista de impressoras</span>
                                    </>
                                )}
                            </button>
                        </div>

                        {connectionError && (
                            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 space-y-3">
                                <p className="font-semibold">{connectionError}</p>
                                <div className="space-y-2">
                                    <p>
                                        Como o CoelhoPDV é acessado por HTTPS, o navegador precisa confiar no
                                        certificado local para conectar com segurança ao QZ Tray pela porta 8181.
                                        A tela tenta a porta local 8182 como alternativa quando necessário.
                                    </p>
                                    <p>
                                        O QZ Tray deve estar instalado e em execução no computador que possui as
                                        impressoras. No Chrome ou Edge, abra <strong>https://localhost:8181</strong>
                                        e autorize o certificado antes de atualizar a lista.
                                    </p>
                                </div>
                            </div>
                        )}

                        {availablePrinters.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                                {availablePrinters.map((p) => (
                                    <div
                                        key={p.value}
                                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all ${
                                            data.pdv_printer === p.value ||
                                            data.delivery_printer === p.value ||
                                            data.kitchen_printer === p.value
                                                ? 'border-blue-600 bg-blue-50 text-blue-700 ring-1 ring-blue-600/20'
                                                : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-slate-50'
                                        }`}
                                    >
                                        <Printer className="w-4 h-4 shrink-0" />
                                        <span className="text-xs font-medium truncate">{p.label}</span>
                                        {(data.pdv_printer === p.value || data.delivery_printer === p.value || data.kitchen_printer === p.value) && (
                                            <CheckCircle2 className="w-4 h-4 shrink-0 ml-auto" />
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : hasScanned && !connectionError ? (
                            <p className="text-xs text-slate-400 text-center italic py-4">
                                Nenhuma impressora foi encontrada neste computador. Verifique se estão instaladas
                                e atualize a lista.
                            </p>
                        ) : !hasScanned ? (
                            <p className="text-xs text-slate-400 text-center italic py-4">
                                Atualize a lista para buscar as impressoras térmicas conectadas a este computador.
                            </p>
                        ) : null}
                    </div>
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                            <LayoutGrid className="w-5 h-5 text-violet-700" />
                            <span>Configurar por Local</span>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
                                <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2">
                                    <LayoutGrid className="w-5 h-5 text-violet-700" />
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-slate-700">
                                        PDV (Frente de Caixa)
                                    </label>
                                    <p className="text-[11px] text-slate-400">
                                        Impressora de cupom / recibo do caixa
                                    </p>
                                </div>
                                <div className="w-full">
                                    <select
                                        value={data.pdv_printer ?? ''}
                                        onChange={(e) => selectPrinter('pdv_printer', e.target.value)}
                                        className={inputClass}
                                    >
                                        <option value="">Selecionar impressora…</option>
                                        {data.pdv_printer && !availablePrinters.some((printer) => printer.value === data.pdv_printer) && (
                                            <option value={data.pdv_printer}>{data.pdv_printer} (não detectada agora)</option>
                                        )}
                                        {availablePrinters.map((p) => (
                                            <option key={p.value} value={p.value}>
                                                {p.label}
                                            </option>
                                        ))}
                                    </select>
                                    {data.pdv_printer && !availablePrinters.some((pr) => pr.value === data.pdv_printer) && (
                                        <p className="text-[11px] text-rose-600 mt-1 font-semibold">
                                            Impressora não está na lista detectada.
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
                                <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2">
                                    <LayoutGrid className="w-5 h-5 text-violet-700" />
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Delivery (Pedidos por Entrega)
                                    </label>
                                    <p className="text-[11px] text-slate-400">
                                        Impressora de comprovante de entregas
                                    </p>
                                </div>
                                <div className="w-full">
                                    <select
                                        value={data.delivery_printer ?? ''}
                                        onChange={(e) => selectPrinter('delivery_printer', e.target.value)}
                                        className={inputClass}
                                    >
                                        <option value="">Selecionar impressora…</option>
                                        {data.delivery_printer && !availablePrinters.some((printer) => printer.value === data.delivery_printer) && (
                                            <option value={data.delivery_printer}>{data.delivery_printer} (não detectada agora)</option>
                                        )}
                                        {availablePrinters.map((p) => (
                                            <option key={p.value} value={p.value}>
                                                {p.label}
                                            </option>
                                        ))}
                                    </select>
                                    {data.delivery_printer && !availablePrinters.some((pr) => pr.value === data.delivery_printer) && (
                                        <p className="text-[11px] text-rose-600 mt-1 font-semibold">
                                            Impressora não está na lista detectada.
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4">
                                <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-2">
                                    <LayoutGrid className="w-5 h-5 text-violet-700" />
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-xs font-bold text-slate-700">
                                        Comanda / Mesas (Cozinha)
                                    </label>
                                    <p className="text-[11px] text-slate-400">
                                        Impressora de comandas da cozinha / salão
                                    </p>
                                </div>
                                <div className="w-full">
                                    <select
                                        value={data.kitchen_printer ?? ''}
                                        onChange={(e) => selectPrinter('kitchen_printer', e.target.value)}
                                        className={inputClass}
                                    >
                                        <option value="">Selecionar impressora…</option>
                                        {data.kitchen_printer && !availablePrinters.some((printer) => printer.value === data.kitchen_printer) && (
                                            <option value={data.kitchen_printer}>{data.kitchen_printer} (não detectada agora)</option>
                                        )}
                                        {availablePrinters.map((p) => (
                                            <option key={p.value} value={p.value}>
                                                {p.label}
                                            </option>
                                        ))}
                                    </select>
                                    {data.kitchen_printer && !availablePrinters.some((pr) => pr.value === data.kitchen_printer) && (
                                        <p className="text-[11px] text-rose-600 mt-1 font-semibold">
                                            Impressora não está na lista detectada.
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/90 p-5 sm:p-6 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-slate-800 border-b border-slate-100 pb-3">
                            <LayoutGrid className="w-5 h-5 text-violet-700" />
                            <span>Papel Térmico</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setData('paper_width', '80mm')}
                                className={`flex items-center gap-2 px-4 py-3 rounded-xl border font-bold text-sm transition-all ${
                                    data.paper_width === '80mm'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm'
                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-blue-300'
                                }`}
                            >
                                <Printer className="w-4 h-4" />
                                <span>80 mm (largo)</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setData('paper_width', '58mm')}
                                className={`flex items-center gap-2 px-4 py-3 rounded-xl border font-bold text-sm transition-all ${
                                    data.paper_width === '58mm'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm'
                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-blue-300'
                                }`}
                            >
                                <Printer className="w-4 h-4" />
                                <span>58 mm (estreito)</span>
                            </button>
                        </div>
                        <p className="rounded-xl border border-violet-100 bg-violet-50 p-3 text-xs font-medium text-violet-800">
                            A auto-impressão de comandas é controlada pelo botão na tela Cozinha.
                        </p>
                    </div>
                    <div className="flex w-full flex-col-reverse gap-3">
                        <div className="flex items-start gap-2 text-xs text-slate-500">
                            <CircleHelp className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>As impressoras precisam estar instaladas no computador que fará a impressão.</span>
                        </div>
                        <button
                            type="submit"
                            disabled={processing}
                            className="inline-flex w-full items-center justify-center px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-bold shadow-sm hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                        >
                            Salvar
                        </button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
