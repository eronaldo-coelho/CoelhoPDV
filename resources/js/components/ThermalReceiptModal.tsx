import React, { useState } from 'react';
import Modal from './Modal';
import { Printer, ReceiptText } from 'lucide-react';
import {
    getThermalPaperWidth,
    printThermalReceiptInBrowser,
    setThermalPaperWidth,
    type ThermalPaperWidth,
    type ThermalReceiptData,
} from '@/lib/thermalPrint';

interface ThermalReceiptModalProps {
    open: boolean;
    onClose: () => void;
    receipt: ThermalReceiptData | null;
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export default function ThermalReceiptModal({ open, onClose, receipt }: ThermalReceiptModalProps) {
    const [paperWidth, setPaperWidth] = useState<ThermalPaperWidth>(() => getThermalPaperWidth());
    const [printing, setPrinting] = useState(false);
    const [printError, setPrintError] = useState<string | null>(null);

    if (!receipt) return null;

    const isKitchen = receipt.kind === 'kitchen_ticket' || receipt.kind === 'order_kitchen';
    const dateLabel = receipt.createdAt
        ? new Date(receipt.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
        : new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

    const handleChangeWidth = (width: ThermalPaperWidth) => {
        setPaperWidth(width);
        setThermalPaperWidth(width);
    };

    const handlePrint = async () => {
        setPrinting(true);
        setPrintError(null);
        try {
            await printThermalReceiptInBrowser(receipt, paperWidth);
        } catch (error) {
            console.error('Não foi possível imprimir o comprovante térmico.', error);
            setPrintError('A impressão não foi concluída. Verifique se a impressora está ligada e selecionada corretamente e tente novamente.');
        } finally {
            setPrinting(false);
        }
    };

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Comprovante Térmico"
            subtitle="Pré-visualização do comprovante para impressão"
            maxWidth="md"
        >
            <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-800/70 px-3 py-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                        <ReceiptText className="h-4 w-4 text-purple-400" />
                        Largura da bobina
                    </span>
                    <div className="flex items-center gap-1.5">
                        {(['80mm', '58mm'] as ThermalPaperWidth[]).map((w) => (
                            <button
                                key={w}
                                type="button"
                                onClick={() => handleChangeWidth(w)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                                    paperWidth === w
                                        ? 'bg-purple-600 text-white shadow-xs'
                                        : 'bg-slate-700/70 text-slate-300 hover:bg-slate-700'
                                }`}
                            >
                                {w}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Thermal paper preview */}
                <div className="h-[50vh] min-h-40 max-h-[32rem] min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-xl bg-slate-950/60 p-3">
                    <div
                        className={`mx-auto box-border h-max min-h-max w-full min-w-0 rounded-sm border border-slate-200 bg-white p-4 font-mono text-xs leading-snug text-slate-950 shadow-lg [overflow-wrap:anywhere] ${
                            paperWidth === '58mm' ? 'max-w-[228px] text-[11px]' : 'max-w-[302px]'
                        }`}
                    >
                        {receipt.storeName && (
                            <p className="text-center font-bold uppercase text-[13px]">{receipt.storeName}</p>
                        )}
                        <div className="my-1.5 border border-slate-900 py-1 text-center font-bold uppercase text-[12px]">
                            {receipt.title}
                        </div>
                        <p className="text-center text-[11px] text-slate-700">
                            {receipt.code} &bull; {dateLabel}
                        </p>

                        {receipt.tableName && (
                            <div className="my-2 bg-slate-950 py-1.5 text-center text-sm font-black text-white">
                                {receipt.tableName}
                                {receipt.sequence ? ` • RODADA #${receipt.sequence}` : ''}
                            </div>
                        )}
                        {receipt.subtitle && (
                            <p className="text-center font-bold text-[11px]">{receipt.subtitle}</p>
                        )}
                        {receipt.partySize && (
                            <p className="text-[11px] mt-1">
                                Pessoas: {receipt.partySize}
                                {receipt.waiterName ? ` | Garçom: ${receipt.waiterName}` : ''}
                            </p>
                        )}
                        {receipt.customerName && (
                            <p className="text-[11px] mt-1">
                                Cliente: {receipt.customerName}
                                {receipt.customerPhone ? ` (${receipt.customerPhone})` : ''}
                            </p>
                        )}
                        {receipt.deliveryAddress && (
                            <p className="text-[11px]">Entrega: {receipt.deliveryAddress}</p>
                        )}

                        <div className="my-2 border-t border-dashed border-slate-500" />

                        <div className="space-y-2">
                            {receipt.items.map((item, idx) => (
                                <div key={idx} className="border-b border-dotted border-slate-300 pb-1.5 last:border-b-0 last:pb-0">
                                    <div className="flex items-start justify-between gap-2 font-bold">
                                        <span className="min-w-0 flex-1 break-words">
                                            <span className="font-black">{item.quantity}x</span> {item.name}
                                        </span>
                                        {!isKitchen && item.totalPrice !== undefined && (
                                            <span className="shrink-0 whitespace-nowrap">{formatBRL(item.totalPrice)}</span>
                                        )}
                                    </div>
                                    {item.complements?.map((c, i) => (
                                        <p key={i} className="pl-3 text-[11px] text-slate-700">
                                            + {c}
                                        </p>
                                    ))}
                                    {item.notes && (
                                        <p className="pl-3 text-[11px] font-bold uppercase text-slate-900">
                                            OBS: {item.notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>

                        {receipt.notes && (
                            <div className="mt-2 border border-dashed border-slate-800 p-1.5 text-[11px] font-bold">
                                OBS. GERAL: {receipt.notes}
                            </div>
                        )}

                        {!isKitchen && receipt.total !== undefined && (
                            <>
                                <div className="my-2 border-t border-dashed border-slate-500" />
                                <div className="space-y-0.5 text-[11px]">
                                    {receipt.subtotal !== undefined && (
                                        <div className="flex justify-between">
                                            <span>Subtotal</span>
                                            <span>{formatBRL(receipt.subtotal)}</span>
                                        </div>
                                    )}
                                    {(receipt.discount ?? 0) > 0 && (
                                        <div className="flex justify-between">
                                            <span>Desconto</span>
                                            <span>- {formatBRL(receipt.discount ?? 0)}</span>
                                        </div>
                                    )}
                                    {(receipt.deliveryFee ?? 0) > 0 && (
                                        <div className="flex justify-between">
                                            <span>Taxa Entrega</span>
                                            <span>{formatBRL(receipt.deliveryFee ?? 0)}</span>
                                        </div>
                                    )}
                                    {(receipt.tip ?? 0) > 0 && (
                                        <div className="flex justify-between">
                                            <span>Gorjeta</span>
                                            <span>{formatBRL(receipt.tip ?? 0)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between border-t border-slate-900 pt-1 text-sm font-black">
                                        <span>TOTAL</span>
                                        <span>{formatBRL(receipt.total)}</span>
                                    </div>
                                    {receipt.paymentMethod && (
                                        <div className="flex justify-between pt-0.5">
                                            <span>Pagamento</span>
                                            <span>{receipt.paymentMethod.toUpperCase()}</span>
                                        </div>
                                    )}
                                    {(receipt.changeAmount ?? 0) > 0 && (
                                        <div className="flex justify-between">
                                            <span>Troco</span>
                                            <span>{formatBRL(receipt.changeAmount ?? 0)}</span>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        <div className="my-2 border-t border-dashed border-slate-500" />
                        {!isKitchen && (
                            <p className="text-center text-[10px] text-slate-600">
                                CoelhoPDV • Obrigado pela preferência!
                            </p>
                        )}
                    </div>
                </div>

                {printError && (
                    <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                        {printError}
                    </p>
                )}

                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={handlePrint}
                        disabled={printing}
                        className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple-600 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-purple-700 disabled:cursor-wait disabled:opacity-60"
                    >
                        <Printer className="h-4 w-4" />
                        {printing ? 'Imprimindo...' : 'Imprimir'}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="cursor-pointer rounded-xl border border-white/10 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-slate-700"
                    >
                        Fechar
                    </button>
                </div>
            </div>
        </Modal>
    );
}
