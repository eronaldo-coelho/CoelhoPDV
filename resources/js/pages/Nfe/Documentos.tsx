import React from 'react';
import { Head, usePage } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import { ArrowLeft, FileText, Download, CheckCircle2, AlertCircle } from 'lucide-react';

interface NfeDocument {
    id: number;
    number?: number | null;
    series?: string | null;
    access_key?: string | null;
    protocol?: string | null;
    status?: string | null;
    pdf_path?: string | null;
    receipt_type?: string | null;
    total?: number;
    error_message?: string | null;
    created_at?: string;
}

interface PageProps {
    order: any;
    documentos: NfeDocument[];
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function NfeDocumentos({ order, documentos }: PageProps) {
    return (
        <AppLayout title="Documentos Fiscais - Pedido #{order.code}">
            <Head title={`Documentos - ${order.code} - CoelhoPDV`} />

            <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => window.history.back()}
                        className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer flex items-center justify-center"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="flex-1">
                        <h1 className="text-xl font-bold text-slate-900">Documentos Fiscais</h1>
                        <p className="text-sm text-slate-500">Pedido #{order.code}</p>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                    <h2 className="text-sm font-bold text-slate-700 mb-4">Documentos Emitidos</h2>

                    {documentos.length === 0 ? (
                        <div className="text-center py-8 text-slate-400 text-sm">
                            Nenhum documento fiscal emitido para este pedido ainda.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {documentos.map((doc) => (
                                <div
                                    key={doc.id}
                                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2 rounded-lg ${
                                            doc.status === 'autorizada' ? 'bg-emerald-50 text-emerald-600' :
                                            doc.status === 'erro' ? 'bg-rose-50 text-rose-600' :
                                            'bg-slate-100 text-slate-600'
                                        }`}>
                                            {doc.status === 'autorizada' ? (
                                                <CheckCircle2 className="w-5 h-5" />
                                            ) : doc.status === 'erro' ? (
                                                <AlertCircle className="w-5 h-5" />
                                            ) : (
                                                <FileText className="w-5 h-5" />
                                            )}
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-800 text-sm">
                                                {doc.receipt_type === 'cupom_fiscal' ? 'Cupom Fiscal (NFC-e)' :
                                                doc.receipt_type === 'cupom_nao_fiscal' ? 'Cupom Não Fiscal' :
                                                doc.receipt_type === 'etv' ? 'ETV' : 'Documento Fiscal'}
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                {doc.access_key ? 'Chave: ' + doc.access_key : '—'} ·
                                                {doc.protocol ? 'Protocolo: ' + doc.protocol : '—'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-xs font-bold px-2 py-1 rounded ${
                                            doc.status === 'autorizada' ? 'bg-emerald-100 text-emerald-700' :
                                            doc.status === 'erro' ? 'bg-rose-100 text-rose-700' :
                                            'bg-slate-100 text-slate-500'
                                        }`}>
                                            {doc.status === 'autorizada' ? 'Autorizada' :
                                            doc.status === 'erro' ? 'Erro' :
                                            doc.status === 'pendente' ? 'Pendente' : '—'}
                                        </span>
                                        {doc.pdf_path && (
                                            <a
                                                href={`/nfe/${doc.id}/pdf`}
                                                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                                            >
                                                <Download className="w-4 h-4" /> Baixar PDF
                                            </a>
                                        )}
                                        {doc.error_message && (
                                            <span className="text-xs text-rose-600">{doc.error_message}</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
