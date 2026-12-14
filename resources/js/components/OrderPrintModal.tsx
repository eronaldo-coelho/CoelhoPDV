import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import Modal from './Modal';
import { CheckCircle2, Printer } from 'lucide-react';
import {
    getThermalPaperWidth,
    printThermalReceiptInBrowser,
    type ThermalReceiptData,
    type ThermalPrinterRole,
} from '@/lib/thermalPrint';

export type PrintDocType = 'cupom_nao_fiscal' | 'cozinha' | 'etv' | 'none';

export interface PrintableOrderItem {
    product_name: string;
    quantity: number;
    unit_price?: number;
    total?: number;
    total_price?: number;
    complements?: Array<{ name: string }> | null;
}

export interface PrintableOrder {
    id: number;
    code: string;
    total: number;
    subtotal?: number;
    discount?: number;
    delivery_fee?: number | null;
    paid_amount?: number;
    change_amount?: number;
    payment_method?: string | null;
    channel?: string | null;
    notes?: string | null;
    delivery_address?: string | null;
    delivery_neighborhood?: string | null;
    created_at?: string;
    customer?: { name: string; phone?: string | null } | null;
    store?: { display_name?: string; name?: string } | null;
    items?: PrintableOrderItem[];
}

interface Props {
    open: boolean;
    onClose: () => void;
    order: PrintableOrder | null;
    primaryColor?: string;
    title?: string;
    closeLabel?: string;
    autoGenerateKitchenSlip?: boolean;
    printerRole?: ThermalPrinterRole;
}

const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

function buildThermalData(order: PrintableOrder, kitchen = false): ThermalReceiptData {
    const addressParts = [order.delivery_address, order.delivery_neighborhood].filter(Boolean);

    return {
        kind: kitchen ? 'order_kitchen' : 'order_customer',
        storeName: order.store?.display_name ?? order.store?.name ?? 'CoelhoPDV',
        title: kitchen ? 'COMANDA DE COZINHA' : 'CUPOM NÃO FISCAL',
        subtitle: order.channel ? `Canal: ${order.channel.toUpperCase()}` : undefined,
        code: `Pedido #${order.code}`,
        customerName: order.customer?.name ?? null,
        customerPhone: order.customer?.phone ?? null,
        deliveryAddress: addressParts.length > 0 ? addressParts.join(' - ') : null,
        createdAt: order.created_at ?? null,
        notes: order.notes ?? null,
        items: (order.items ?? []).map((item) => ({
            name: item.product_name,
            quantity: item.quantity,
            unitPrice: item.unit_price,
            totalPrice: item.total ?? item.total_price ?? 0,
            complements: (item.complements ?? []).map((c) => c.name).filter(Boolean),
        })),
        subtotal: order.subtotal,
        discount: order.discount,
        deliveryFee: order.delivery_fee ?? 0,
        total: order.total,
        paymentMethod: order.payment_method ?? null,
        paidAmount: order.paid_amount,
        changeAmount: order.change_amount,
    };
}

export default function OrderPrintModal({
    open,
    onClose,
    order,
    primaryColor = '#7c3aed',
    title = 'Pedido Concluído!',
    closeLabel = 'Fechar',
    autoGenerateKitchenSlip = false,
    printerRole = 'pdv',
}: Props) {
    const paperWidth = getThermalPaperWidth();
    const { printerConfig } = usePage<{
        printerConfig?: { auto_print?: boolean } | null;
    }>().props;
    const autoPrintKitchen = Boolean(printerConfig?.auto_print);
    const [isPrinting, setIsPrinting] = useState(false);
    const [printError, setPrintError] = useState<string | null>(null);
    const printedReceiptsRef = useRef<Set<number>>(new Set());
    const printedKitchenSlipsRef = useRef<Set<number>>(new Set());

    useEffect(() => {
        if (!open || !order) return;

        const shouldPrintReceipt = !printedReceiptsRef.current.has(order.id);
        const shouldPrintKitchenSlip = autoGenerateKitchenSlip
            && autoPrintKitchen
            && (order.items?.length ?? 0) > 0
            && !printedKitchenSlipsRef.current.has(order.id);

        if (!shouldPrintReceipt && !shouldPrintKitchenSlip) return;

        if (shouldPrintReceipt) {
            printedReceiptsRef.current.add(order.id);
        }
        if (shouldPrintKitchenSlip) {
            printedKitchenSlipsRef.current.add(order.id);
        }

        setPrintError(null);
        setIsPrinting(true);

        const printAutomatically = async () => {
            const errors: string[] = [];

            if (shouldPrintReceipt) {
                try {
                    await printThermalReceiptInBrowser(buildThermalData(order), paperWidth, printerRole);
                } catch (error) {
                    errors.push(error instanceof Error ? error.message : 'Não foi possível imprimir o comprovante pelo QZ Tray.');
                }
            }

            if (shouldPrintKitchenSlip) {
                try {
                    await printThermalReceiptInBrowser(buildThermalData(order, true), paperWidth, 'kitchen');
                } catch (error) {
                    errors.push(error instanceof Error ? error.message : 'Não foi possível imprimir a comanda pelo QZ Tray.');
                }
            }

            if (errors.length > 0) {
                setPrintError(errors.join(' '));
            }
        };

        void printAutomatically().finally(() => setIsPrinting(false));
    }, [open, order, autoGenerateKitchenSlip, autoPrintKitchen, paperWidth, printerRole]);

    const handlePrint = () => {
        if (!order) return;

        setPrintError(null);
        setIsPrinting(true);
        void printThermalReceiptInBrowser(buildThermalData(order, false), paperWidth, printerRole)
            .catch((error: unknown) => {
                setPrintError(error instanceof Error ? error.message : 'Não foi possível imprimir pelo QZ Tray.');
            })
            .finally(() => setIsPrinting(false));
    };

    return (
        <Modal open={open && !!order} onClose={onClose} title={title} maxWidth="md">
            {order && (
                <div className="space-y-4 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/15">
                        <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                    </div>

                    <div>
                        <p className="text-sm text-slate-400">Pedido #{order.code}</p>
                        <p className="mt-1 text-3xl font-extrabold text-white">{formatBRL(order.total)}</p>
                        {(order.change_amount ?? 0) > 0 && (
                            <p className="mt-1 text-sm font-bold text-emerald-400">
                                Troco: {formatBRL(order.change_amount ?? 0)}
                            </p>
                        )}
                    </div>

                    <div className="flex gap-2 pt-1">
                        <button
                            type="button"
                            onClick={handlePrint}
                            className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 text-sm font-bold text-white transition hover:bg-violet-500"
                            disabled={isPrinting}
                        >
                            <Printer className="h-4 w-4" />
                            {isPrinting ? 'Imprimindo...' : 'Imprimir'}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{ backgroundColor: primaryColor }}
                            className="flex-1 cursor-pointer rounded-xl py-3 text-sm font-bold text-white"
                        >
                            {closeLabel}
                        </button>
                    </div>

                    {printError && (
                        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-left text-xs text-rose-200">
                            {printError}
                        </div>
                    )}
                </div>
            )}
        </Modal>
    );
}
