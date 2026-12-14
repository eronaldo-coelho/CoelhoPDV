import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import AppLayout from '@/components/AppLayout';
import PointPaymentModal from '@/components/PointPaymentModal';
import Modal from '@/components/Modal';
import ProductComplementsModal, {
    type ModalProduct,
    type SelectedComplementResult,
} from '@/components/ProductComplementsModal';
import ThermalReceiptModal from '@/components/ThermalReceiptModal';
import { printKitchenTicketAutomatically, type ThermalReceiptData } from '@/lib/thermalPrint';
import {
    AlertTriangle,
    ArrowLeft,
    Banknote,
    Check,
    CheckCircle2,
    Clock,
    CreditCard,
    CircleAlert,
    Equal,
    Flame,
    Loader2,
    Minus,
    Package,
    Pencil,
    Plus,
    Printer,
    QrCode,
    ReceiptText,
    Search,
    Send,
    Smartphone,
    Trash2,
    Users,
    Wallet,
    X,
} from 'lucide-react';

interface Category {
    id: number;
    name: string;
}

interface Product extends ModalProduct {
    category_id?: number | null;
    stock_quantity: number;
    track_stock: boolean;
}

interface TicketItem {
    id: number;
    product_name: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    complements?: { id?: number; name?: string; price?: number; group_name?: string }[] | null;
    notes?: string | null;
}

interface Ticket {
    id: number;
    sequence: number;
    status: string;
    notes?: string | null;
    submitted_at: string;
    items: TicketItem[];
}

interface Payment {
    amount: number;
    method: string;
    created_at?: string;
}

interface Session {
    id: number;
    party_size: number;
    status: string;
    opened_at: string | null;
    restaurant_table: { name: string };
    waiter?: { name: string } | null;
    opened_by?: { name: string } | null;
    store?: { display_name?: string; name?: string } | null;
    tickets: Ticket[];
    payments: Payment[];
}

interface Props {
    session: Session;
    products: Product[];
    categories?: Category[];
    pointPaymentEnabled?: boolean;
}

interface SelectedItem {
    lineKey: string;
    product: Product;
    quantity: number;
    unit_price: number;
    complements: SelectedComplementResult[];
}

const STATUS_BADGE: Record<string, { bg: string; text: string; label: string }> = {
    open: { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Em atendimento' },
    settling: { bg: 'bg-rose-100', text: 'text-rose-800', label: 'Fechando conta' },
    closed: { bg: 'bg-emerald-100', text: 'text-emerald-800', label: 'Fechada' },
    cancelled: { bg: 'bg-slate-100', text: 'text-slate-700', label: 'Cancelada' },
};

const TICKET_STATUS_CONF: Record<
    string,
    { bg: string; text: string; label: string; icon: React.ComponentType<{ className?: string }> }
> = {
    queued: { bg: 'bg-amber-100', text: 'text-amber-800', label: 'Aguardando', icon: Clock },
    preparing: { bg: 'bg-blue-100', text: 'text-blue-800', label: 'Preparando', icon: Flame },
    ready: { bg: 'bg-emerald-100', text: 'text-emerald-800', label: 'Pronto', icon: CheckCircle2 },
    served: { bg: 'bg-slate-100', text: 'text-slate-700', label: 'Entregue', icon: CheckCircle2 },
    cancelled: { bg: 'bg-rose-100', text: 'text-rose-700', label: 'Cancelado', icon: X },
};

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const buildLineKey = (productId: number, complements: SelectedComplementResult[] = []) => {
    if (complements.length === 0) return String(productId);
    const sorted = complements.map((c) => c.id).sort((a, b) => a - b);
    return `${productId}__${sorted.join('|')}`;
};

interface PaymentRow {
    method: string;
    amount: string;
    cashReceived: string;
}

const PAYMENT_METHODS = [
    { id: 'pix', label: 'PIX', icon: QrCode },
    { id: 'dinheiro', label: 'Dinheiro', icon: Banknote },
    { id: 'credito', label: 'Crédito', icon: CreditCard },
    { id: 'debito', label: 'Débito', icon: Smartphone },
] as const;

const splitEqually = (total: number, count: number): string[] => {
    const safeCount = Math.max(1, count);
    const totalCents = Math.max(0, Math.round(total * 100));
    const base = Math.floor(totalCents / safeCount);
    const remainder = totalCents % safeCount;
    return Array.from({ length: safeCount }, (_, i) =>
        ((base + (i < remainder ? 1 : 0)) / 100).toFixed(2)
    );
};

const rebalancePayments = (
    current: PaymentRow[],
    changedIndex: number,
    rawValue: string,
    total: number
): PaymentRow[] => {
    const totalCents = Math.max(0, Math.round(total * 100));
    const parsed = Number(rawValue.replace(',', '.'));
    const safeParsed = Number.isFinite(parsed) ? parsed : 0;
    const clampedCents = Math.min(totalCents, Math.max(0, Math.round(safeParsed * 100)));

    if (current.length === 1) {
        return [{ ...current[0], amount: rawValue }];
    }

    const othersCount = current.length - 1;
    const remainingCents = Math.max(0, totalCents - clampedCents);
    const baseOther = Math.floor(remainingCents / othersCount);
    const remainder = remainingCents % othersCount;

    let otherIdx = 0;
    return current.map((p, idx) => {
        if (idx === changedIndex) {
            return { ...p, amount: rawValue };
        }
        const cents = baseOther + (otherIdx < remainder ? 1 : 0);
        otherIdx += 1;
        return { ...p, amount: (cents / 100).toFixed(2) };
    });
};

export default function Show({ session, products, categories = [], pointPaymentEnabled = false }: Props) {
    const { flash, printerConfig } = usePage<{
        flash?: { error?: string | null; lastKitchenTicket?: Ticket | null };
        printerConfig?: { auto_print?: boolean } | null;
    }>().props;
    const [activeTab, setActiveTab] = useState<'menu' | 'rounds'>('menu');
    const [search, setSearch] = useState('');
    const [selectedCat, setSelectedCat] = useState<number | 'all'>('all');
    const [items, setItems] = useState<SelectedItem[]>([]);
    const [notes, setNotes] = useState('');
    const [complementProduct, setComplementProduct] = useState<Product | null>(null);
    const [sending, setSending] = useState(false);
    const [errorModalMessage, setErrorModalMessage] = useState<string | null>(null);

    // Modal de Fechar Conta
    const [closeModalOpen, setCloseModalOpen] = useState(false);
    const [payments, setPayments] = useState<PaymentRow[]>([
        { method: 'pix', amount: '', cashReceived: '' },
    ]);
    const [partySizeModalOpen, setPartySizeModalOpen] = useState(false);
    const [partySizeInput, setPartySizeInput] = useState(String(session.party_size));
    const [partySizeError, setPartySizeError] = useState<string | null>(null);
    const [updatingPartySize, setUpdatingPartySize] = useState(false);
    const [discount, setDiscount] = useState(0);
    const [tip, setTip] = useState(0);
    const [closing, setClosing] = useState(false);
    const [closeErrors, setCloseErrors] = useState<string[]>([]);
    const [pointPayment, setPointPayment] = useState<{
        open: boolean;
        transactionId: number | null;
        orderCode: string | null;
        amount: number;
    }>({ open: false, transactionId: null, orderCode: null, amount: 0 });

    // Modal de Comprovante Térmico
    const [thermalReceipt, setThermalReceipt] = useState<ThermalReceiptData | null>(null);

    useEffect(() => {
        const interval = window.setInterval(() => {
            router.reload({ only: ['session', 'products'] });
        }, 8000);
        return () => window.clearInterval(interval);
    }, []);

    const buildTicketThermalData = (ticket: Ticket): ThermalReceiptData => ({
        kind: 'kitchen_ticket',
        storeName: session.store?.display_name ?? session.store?.name ?? 'CoelhoPDV',
        title: 'COMANDA DE COZINHA',
        code: `Ticket #${ticket.id}`,
        tableName: session.restaurant_table.name,
        sequence: ticket.sequence,
        partySize: session.party_size,
        waiterName: session.waiter?.name ?? session.opened_by?.name ?? null,
        createdAt: ticket.submitted_at,
        notes: ticket.notes ?? null,
        items: ticket.items.map((item) => ({
            name: item.product_name,
            quantity: item.quantity,
            complements: (item.complements ?? [])
                .filter((c) => Boolean(c.name))
                .map((c) => (c.group_name ? `${c.group_name}: ${c.name}` : String(c.name))),
            notes: item.notes ?? null,
        })),
    });

    const buildSessionConferenceThermalData = (): ThermalReceiptData => {
        const allItems = session.tickets
            .filter((t) => t.status !== 'cancelled')
            .flatMap((t) =>
                t.items.map((item) => ({
                    name: item.product_name,
                    quantity: item.quantity,
                    unitPrice: Number(item.unit_price),
                    totalPrice: Number(item.total_price),
                    complements: (item.complements ?? [])
                        .filter((c) => Boolean(c.name))
                        .map((c) => (c.group_name ? `${c.group_name}: ${c.name}` : String(c.name))),
                }))
            );

        return {
            kind: 'order_customer',
            storeName: session.store?.display_name ?? session.store?.name ?? 'CoelhoPDV',
            title: 'CONFERÊNCIA DE MESA',
            code: `Comanda #${session.id}`,
            tableName: session.restaurant_table.name,
            partySize: session.party_size,
            waiterName: session.waiter?.name ?? session.opened_by?.name ?? null,
            createdAt: session.opened_at,
            items: allItems,
            subtotal: sessionTotal,
            total: sessionTotal,
        };
    };

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return products.filter((p) => {
            if (selectedCat !== 'all' && p.category_id !== selectedCat) return false;
            if (!q) return true;
            return p.name.toLowerCase().includes(q);
        });
    }, [products, search, selectedCat]);

    const cartQtyById = useMemo(() => {
        const map = new Map<number, number>();
        items.forEach((i) => map.set(i.product.id, (map.get(i.product.id) ?? 0) + i.quantity));
        return map;
    }, [items]);

    const stockMessageFor = (product: Product, quantityToAdd = 1) => {
        if (!product.track_stock) return null;
        if (product.stock_quantity <= 0) {
            return 'Este produto está indisponível no momento.';
        }

        const quantityInRound = cartQtyById.get(product.id) ?? 0;
        if (quantityInRound + quantityToAdd > product.stock_quantity) {
            const available = product.stock_quantity - quantityInRound;
            return available > 0
                ? `Há apenas ${available} ${available === 1 ? 'unidade disponível' : 'unidades disponíveis'} deste produto.`
                : 'A quantidade disponível deste produto já foi incluída no pedido.';
        }

        return null;
    };

    const addItemToRound = (product: Product, complements: SelectedComplementResult[] = []) => {
        const stockMessage = stockMessageFor(product);
        if (stockMessage) {
            setErrorModalMessage(stockMessage);
            return;
        }

        const lineKey = buildLineKey(product.id, complements);
        const compSum = complements.reduce((s, c) => s + Number(c.price || 0), 0);
        const unitPrice = Number(product.price) + compSum;

        setItems((prev) => {
            const existing = prev.find((i) => i.lineKey === lineKey);
            if (existing) {
                return prev.map((i) =>
                    i.lineKey === lineKey ? { ...i, quantity: i.quantity + 1 } : i
                );
            }
            return [
                ...prev,
                {
                    lineKey,
                    product,
                    quantity: 1,
                    unit_price: unitPrice,
                    complements,
                },
            ];
        });
    };

    const handleProductClick = (product: Product) => {
        const stockMessage = stockMessageFor(product);
        if (stockMessage) {
            setErrorModalMessage(stockMessage);
            return;
        }

        if (product.complement_groups && product.complement_groups.length > 0) {
            setComplementProduct(product);
            return;
        }
        addItemToRound(product);
    };

    const updateQty = (lineKey: string, delta: number) => {
        const item = items.find((selectedItem) => selectedItem.lineKey === lineKey);
        if (delta > 0 && item) {
            const stockMessage = stockMessageFor(item.product, delta);
            if (stockMessage) {
                setErrorModalMessage(stockMessage);
                return;
            }
        }

        setItems((prev) =>
            prev
                .map((i) => (i.lineKey === lineKey ? { ...i, quantity: i.quantity + delta } : i))
                .filter((i) => i.quantity > 0)
        );
    };

    const removeItem = (lineKey: string) => {
        setItems((prev) => prev.filter((i) => i.lineKey !== lineKey));
    };

    const submitRound = () => {
        if (items.length === 0 || sending) return;
        setErrorModalMessage(null);
        setSending(true);
        const payloadItems = items.map((i) => ({
            product_id: i.product.id,
            quantity: i.quantity,
            complements: i.complements.map((c) => ({ id: c.id })),
        }));

        router.post(
            `/mesas/sessoes/${session.id}/tickets`,
            { items: payloadItems, notes },
            {
                preserveScroll: true,
                onSuccess: (page) => {
                    setItems([]);
                    setNotes('');
                    setSending(false);

                    const responseProps = page.props as {
                        flash?: { lastKitchenTicket?: Ticket | null };
                        printerConfig?: { auto_print?: boolean } | null;
                    };
                    const ticket = responseProps.flash?.lastKitchenTicket;

                    if ((responseProps.printerConfig?.auto_print ?? printerConfig?.auto_print) && ticket) {
                        setErrorModalMessage(null);
                        void printKitchenTicketAutomatically(ticket.id, buildTicketThermalData(ticket)).catch((error: unknown) => {
                            console.error('Não foi possível imprimir automaticamente o pedido da cozinha.', error);
                            setErrorModalMessage(
                                'O pedido foi enviado, mas a impressão não foi concluída. Verifique a impressora da cozinha e tente imprimir novamente.',
                            );
                        });
                    }
                },
                onError: (errors) => {
                    const messages = Object.values(errors).flat().filter(Boolean) as string[];
                    const message = messages.join(' ');
                    setErrorModalMessage(
                        /estoque insuficiente/i.test(message)
                            ? 'Não há quantidade disponível suficiente para um ou mais produtos. Confira o estoque e ajuste o pedido.'
                            : messages.length > 0
                              ? message
                              : 'Não foi possível enviar o pedido. Verifique a conexão e tente novamente.',
                    );
                },
                onFinish: () => setSending(false),
            }
        );
    };

    const sessionTotal = useMemo(
        () =>
            session.tickets
                .filter((t) => t.status !== 'cancelled')
                .reduce(
                    (sum, t) =>
                        sum + t.items.reduce((s, i) => s + (Number(i.total_price) || 0), 0),
                    0
                ),
        [session.tickets]
    );

    const roundSubtotal = useMemo(
        () => items.reduce((sum, i) => sum + i.unit_price * i.quantity, 0),
        [items]
    );

    const totalItemsInRound = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalWithTip = Math.max(0, sessionTotal - discount + tip);
    const totalPaid = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const remainingToPay = Math.max(0, totalWithTip - totalPaid);

    const openCloseModal = () => {
        setCloseErrors([]);
        setPayments([{ method: 'pix', amount: totalWithTip.toFixed(2), cashReceived: '' }]);
        setCloseModalOpen(true);
    };

    const updateSplitCount = (count: number) => {
        const safeCount = Math.max(1, Math.min(12, count));
        const amounts = splitEqually(totalWithTip, safeCount);
        setCloseErrors([]);
        setPayments((prev) =>
            Array.from({ length: safeCount }, (_, i) => ({
                method: prev[i]?.method ?? (i === 0 ? 'pix' : 'dinheiro'),
                amount: amounts[i],
                cashReceived: prev[i]?.cashReceived ?? '',
            }))
        );
    };

    const handleDiscountChange = (val: number) => {
        const nextDiscount = Math.max(0, Math.min(sessionTotal, val));
        const nextTotal = Math.max(0, sessionTotal - nextDiscount + tip);
        const amounts = splitEqually(nextTotal, payments.length);
        setDiscount(nextDiscount);
        setPayments((prev) => prev.map((p, i) => ({ ...p, amount: amounts[i] })));
    };

    const handleTipChange = (val: number) => {
        const nextTip = Math.max(0, val);
        const nextTotal = Math.max(0, sessionTotal - discount + nextTip);
        const amounts = splitEqually(nextTotal, payments.length);
        setTip(nextTip);
        setPayments((prev) => prev.map((p, i) => ({ ...p, amount: amounts[i] })));
    };

    const handleCloseSession = async (e: React.FormEvent) => {
        e.preventDefault();
        if (closing) return;

        const errors: string[] = [];
        if (totalWithTip > 0 && remainingToPay > 0.01) {
            errors.push(`Ainda faltam ${formatBRL(remainingToPay)} para completar o total da conta.`);
        }

        payments.forEach((p, idx) => {
            const amt = Number(p.amount) || 0;
            if (p.method === 'dinheiro' && p.cashReceived.trim() !== '') {
                const received = Number(p.cashReceived) || 0;
                if (received < amt) {
                    errors.push(
                        `No pagamento #${idx + 1} (Dinheiro), o valor recebido (${formatBRL(received)}) é menor que o valor a pagar (${formatBRL(amt)}).`
                    );
                }
            }
        });

        if (errors.length > 0) {
            setCloseErrors(errors);
            return;
        }

        if (pointPayment.transactionId) {
            setPointPayment((current) => ({ ...current, open: true }));
            return;
        }

        const nonZeroPayments = payments
            .map((p) => ({
                method: p.method,
                amount: Number((Number(p.amount) || 0).toFixed(2)),
            }))
            .filter((p) => p.amount > 0);

        const payloadPayments =
            nonZeroPayments.length > 0
                ? nonZeroPayments
                : [{ method: payments[0]?.method ?? 'dinheiro', amount: 0 }];

        setCloseErrors([]);
        setClosing(true);

        if (pointPaymentEnabled) {
            try {
                const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
                const response = await fetch(`/mesas/sessoes/${session.id}/point-payment`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token || '' },
                    body: JSON.stringify({ discount: Number(discount) || 0, tip: Number(tip) || 0 }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.message || 'Não foi possível enviar a cobrança à maquininha.');
                setPointPayment({ open: true, transactionId: result.transaction_id, orderCode: result.order_code, amount: Number(result.amount) });
            } catch (paymentError) {
                setCloseErrors([paymentError instanceof Error ? paymentError.message : 'Não foi possível iniciar o pagamento na maquininha.']);
            } finally {
                setClosing(false);
            }
            return;
        }

        router.post(
            `/mesas/sessoes/${session.id}/fechar`,
            {
                payments: payloadPayments,
                discount: Number(discount) || 0,
                tip: Number(tip) || 0,
            },
            {
                onError: (serverErrors) => {
                    setClosing(false);
                    const msgs = Object.values(serverErrors).flat().filter(Boolean) as string[];
                    setCloseErrors(
                        msgs.length > 0
                            ? msgs
                            : ['Não foi possível fechar a comanda. Verifique os dados e tente novamente.']
                    );
                },
                onFinish: () => setClosing(false),
            }
        );
    };

    const openedAtLabel = () => {
        if (!session.opened_at) return '';
        const diff = Date.now() - new Date(session.opened_at).getTime();
        const minutes = Math.max(0, Math.floor(diff / 60000));
        if (minutes < 1) return 'Agora';
        if (minutes < 60) return `Há ${minutes} min`;
        const hours = Math.floor(minutes / 60);
        return `Há ${hours}h ${minutes % 60}m`;
    };

    const openPartySizeModal = () => {
        setPartySizeInput(String(session.party_size));
        setPartySizeError(null);
        setPartySizeModalOpen(true);
    };

    const updatePartySize = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setUpdatingPartySize(true);
        setPartySizeError(null);

        router.patch(
            `/mesas/sessoes/${session.id}/pessoas`,
            { party_size: Number(partySizeInput) },
            {
                preserveScroll: true,
                onSuccess: () => setPartySizeModalOpen(false),
                onError: (errors) => setPartySizeError(errors.party_size ?? 'Não foi possível atualizar a quantidade de pessoas.'),
                onFinish: () => setUpdatingPartySize(false),
            },
        );
    };

    const statusConf = STATUS_BADGE[session.status] ?? STATUS_BADGE.open;

    return (
        <AppLayout title={`Comanda ${session.restaurant_table.name}`}>
            <Head title={`Comanda ${session.restaurant_table.name}`} />

            <div className="flex min-h-0 flex-1 flex-col bg-slate-50/70 pb-10 xl:h-[calc(100dvh-7rem)] xl:overflow-hidden xl:pb-0">
                {/* Header fixo padrão CoelhoPDV */}
                <div className="bg-white border-b border-slate-200/80 sticky top-0 z-20">
                    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3.5">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <Link
                                    href="/mesas"
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shrink-0"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    Mesas
                                </Link>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight truncate">
                                            {session.restaurant_table.name} • Comanda #{session.id}
                                        </h1>
                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusConf.bg} ${statusConf.text}`}
                                        >
                                            {statusConf.label}
                                        </span>
                                    </div>
                                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                        <span className="flex items-center gap-1">
                                            <Users className="w-3.5 h-3.5" />
                                            {session.party_size} pessoa(s)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={openPartySizeModal}
                                            title="Alterar quantidade de pessoas"
                                            aria-label="Alterar quantidade de pessoas"
                                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold text-violet-700 hover:bg-violet-50 transition cursor-pointer"
                                        >
                                            <Pencil className="w-3 h-3" />
                                            Alterar
                                        </button>
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5" />
                                            {openedAtLabel()}
                                        </span>
                                        {(session.waiter ?? session.opened_by) && (
                                            <span>Garçom: {(session.waiter ?? session.opened_by)?.name}</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-right">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Total Consumido
                                    </p>
                                    <p className="text-base font-extrabold text-slate-900 tabular-nums">
                                        {formatBRL(sessionTotal)}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setThermalReceipt(buildSessionConferenceThermalData())}
                                    disabled={session.tickets.length === 0}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-40 cursor-pointer"
                                >
                                    <Printer className="w-4 h-4" />
                                    Conferência
                                </button>

                                <button
                                    type="button"
                                    onClick={openCloseModal}
                                    disabled={session.tickets.length === 0}
                                    style={{ backgroundColor: 'var(--brand-primary)' }}
                                    className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-95 transition disabled:opacity-40 cursor-pointer"
                                >
                                    <Wallet className="w-4 h-4" />
                                    Fechar Conta
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Conteúdo 12 colunas estilo PDV */}
                <div className="max-w-[1600px] mx-auto w-full px-4 sm:px-6 pt-5 grid grid-cols-1 xl:min-h-0 xl:flex-1 xl:grid-cols-12 xl:grid-rows-[minmax(0,1fr)] gap-4 xl:items-stretch">
                    {/* Coluna Esquerda: Cardápio / Rodadas */}
                    <div className="xl:col-span-8 xl:h-full xl:min-h-0">
                        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-3 xl:flex xl:h-full xl:min-h-0 xl:flex-col">
                            {/* Tabs Cardápio / Rodadas */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('menu')}
                                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                            activeTab === 'menu'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        Cardápio ({products.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('rounds')}
                                        className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                            activeTab === 'rounds'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        Rodadas Enviadas ({session.tickets.length})
                                    </button>
                                </div>

                                {activeTab === 'menu' && (
                                    <div className="relative flex-1 sm:max-w-xs">
                                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            type="text"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            placeholder="Buscar produto..."
                                            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-purple-500 transition"
                                        />
                                        {search && (
                                            <button
                                                type="button"
                                                onClick={() => setSearch('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {activeTab === 'menu' ? (
                                <>
                                    {/* Categorias */}
                                    {categories.length > 0 && (
                                        <div className="flex gap-2 overflow-x-auto pb-1">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedCat('all')}
                                                style={
                                                    selectedCat === 'all'
                                                        ? { backgroundColor: 'var(--brand-primary)' }
                                                        : undefined
                                                }
                                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                                                    selectedCat === 'all'
                                                        ? 'text-white shadow-xs'
                                                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                                                }`}
                                            >
                                                Todos
                                            </button>
                                            {categories.map((cat) => {
                                                const active = selectedCat === cat.id;
                                                return (
                                                    <button
                                                        key={cat.id}
                                                        type="button"
                                                        onClick={() => setSelectedCat(cat.id)}
                                                        style={
                                                            active
                                                                ? { backgroundColor: 'var(--brand-primary)' }
                                                                : undefined
                                                        }
                                                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                                                            active
                                                                ? 'text-white shadow-xs'
                                                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        {cat.name}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    {/* Grid de Produtos */}
                                    {filteredProducts.length === 0 ? (
                                        <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-xs text-slate-500">
                                            Nenhum produto encontrado.
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-[calc(100vh-270px)] overflow-y-auto pr-1 xl:max-h-none xl:min-h-0 xl:flex-1">
                                            {filteredProducts.map((product) => {
                                                const qty = cartQtyById.get(product.id) ?? 0;
                                                const isSoldOut = product.track_stock && product.stock_quantity <= 0;
                                                return (
                                                    <button
                                                        key={product.id}
                                                        type="button"
                                                        onClick={() => handleProductClick(product)}
                                                        className={`relative h-[200px] w-full bg-white rounded-2xl border transition-all overflow-hidden text-left flex flex-col cursor-pointer active:scale-[0.98] group ${
                                                            qty > 0
                                                                ? 'border-purple-500 ring-2 ring-purple-500/15'
                                                                : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                                                        }`}
                                                    >
                                                        {qty > 0 && (
                                                            <span
                                                                style={{ backgroundColor: 'var(--brand-primary)' }}
                                                                aria-label={`${qty} ${qty === 1 ? 'unidade' : 'unidades'} deste produto na nova rodada`}
                                                                title={`${qty} ${qty === 1 ? 'unidade' : 'unidades'} na nova rodada`}
                                                                className="absolute top-2 right-2 z-10 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white shadow-md ring-2 ring-white/90 tabular-nums"
                                                            >
                                                                {qty}x no pedido
                                                            </span>
                                                        )}

                                                        <div className="h-24 w-full shrink-0 bg-slate-100 flex items-center justify-center overflow-hidden">
                                                            {product.image_url ? (
                                                                <img
                                                                    src={product.image_url}
                                                                    alt={product.name}
                                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                                                />
                                                            ) : (
                                                                <Package className="w-7 h-7 text-slate-300" />
                                                            )}
                                                        </div>

                                                        <div className="p-2.5 flex-1 flex flex-col justify-between">
                                                            <div>
                                                                <p className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">
                                                                    {product.name}
                                                                </p>
                                                                {product.complement_groups &&
                                                                    product.complement_groups.length > 0 && (
                                                                        <p className="mt-0.5 text-[10px] font-semibold text-purple-600">
                                                                            + Complementos
                                                                        </p>
                                                                    )}
                                                            </div>
                                                            <div className="flex items-baseline justify-between gap-2">
                                                                <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                                                                    {formatBRL(Number(product.price))}
                                                                </p>
                                                                {product.track_stock && (
                                                                    <span
                                                                        className={`shrink-0 text-[10px] font-semibold tabular-nums ${
                                                                            isSoldOut
                                                                                ? 'text-rose-600'
                                                                                : product.stock_quantity <= 5
                                                                                  ? 'text-amber-600'
                                                                                  : 'text-slate-400'
                                                                        }`}
                                                                    >
                                                                        {isSoldOut ? 'Sem estoque' : `${product.stock_quantity} un`}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            ) : session.tickets.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center text-xs text-slate-500">
                                    Nenhuma rodada enviada para a cozinha ainda.
                                </div>
                            ) : (
                                <div className="space-y-3 max-h-[calc(100vh-230px)] overflow-y-auto pr-1 xl:max-h-none xl:min-h-0 xl:flex-1">
                                    <AnimatePresence mode="popLayout">
                                        {session.tickets.map((ticket) => {
                                            const conf =
                                                TICKET_STATUS_CONF[ticket.status] ??
                                                TICKET_STATUS_CONF.queued;
                                            const Icon = conf.icon;
                                            return (
                                                <motion.div
                                                    key={ticket.id}
                                                    layout
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0 }}
                                                    className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5"
                                                >
                                                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-xs font-bold text-slate-900">
                                                                Rodada #{ticket.sequence}
                                                            </span>
                                                            <span
                                                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${conf.bg} ${conf.text}`}
                                                            >
                                                                <Icon className="w-3 h-3" />
                                                                {conf.label}
                                                            </span>
                                                            <span className="text-[11px] text-slate-400">
                                                                {new Date(ticket.submitted_at).toLocaleTimeString(
                                                                    'pt-BR',
                                                                    { hour: '2-digit', minute: '2-digit' }
                                                                )}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setThermalReceipt(buildTicketThermalData(ticket))
                                                            }
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-purple-300 hover:text-purple-700 transition cursor-pointer"
                                                        >
                                                            <Printer className="w-3.5 h-3.5" />
                                                            Comanda Cozinha
                                                        </button>
                                                    </div>

                                                    <div className="mt-2 space-y-2">
                                                        {ticket.items.map((item) => (
                                                            <div key={item.id} className="space-y-0.5">
                                                                <div className="flex items-center justify-between text-xs text-slate-700">
                                                                    <span>
                                                                        <strong className="text-slate-900">
                                                                            {item.quantity}×
                                                                        </strong>{' '}
                                                                        {item.product_name}
                                                                        {item.notes && (
                                                                            <span className="ml-2 text-amber-700 font-semibold">
                                                                                (Obs: {item.notes})
                                                                            </span>
                                                                        )}
                                                                    </span>
                                                                    <span className="font-semibold text-slate-900 tabular-nums">
                                                                        {formatBRL(Number(item.total_price))}
                                                                    </span>
                                                                </div>
                                                                {item.complements && item.complements.length > 0 && (
                                                                    <div className="pl-4 space-y-0.5">
                                                                        {item.complements.map((comp, ci) =>
                                                                            comp.name ? (
                                                                                <p
                                                                                    key={comp.id ?? ci}
                                                                                    className="text-[11px] text-slate-500"
                                                                                >
                                                                                    + {comp.name}
                                                                                    {Number(comp.price) > 0 && (
                                                                                        <span className="ml-1 text-slate-400 tabular-nums">
                                                                                            (+{formatBRL(Number(comp.price))})
                                                                                        </span>
                                                                                    )}
                                                                                </p>
                                                                            ) : null
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                    {ticket.notes && (
                                                        <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                                                            Obs. rodada: {ticket.notes}
                                                        </p>
                                                    )}
                                                </motion.div>
                                            );
                                        })}
                                    </AnimatePresence>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Coluna Direita: Carrinho da Nova Rodada (claro, padrão PDV!) */}
                    <div className="xl:col-span-4 xl:h-full xl:min-h-0">
                        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs space-y-4 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:space-y-0 xl:gap-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div className="flex items-center gap-2">
                                    <ReceiptText className="w-4 h-4 text-purple-600" />
                                    <h2 className="text-sm font-bold text-slate-900">Nova Rodada</h2>
                                </div>
                                <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-800 tabular-nums">
                                    {totalItemsInRound} {totalItemsInRound === 1 ? 'item' : 'itens'}
                                </span>
                            </div>

                            {items.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-10 px-4 text-center">
                                    <p className="text-xs font-semibold text-slate-600">
                                        Nenhum item selecionado
                                    </p>
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Clique nos produtos do cardápio ao lado para montar a rodada.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="max-h-[340px] min-h-0 space-y-1.5 overflow-y-auto pr-1 xl:max-h-none xl:flex-1">
                                        <AnimatePresence mode="popLayout">
                                            {items.map((item) => (
                                                <motion.div
                                                    key={item.lineKey}
                                                    layout
                                                    initial={{ opacity: 0, y: 8 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, scale: 0.95 }}
                                                    className="rounded-lg border border-slate-200/80 bg-slate-50/60 p-2 space-y-1"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="text-[11px] font-bold text-slate-900 truncate">
                                                                {item.product.name}
                                                            </p>
                                                            {item.complements.length > 0 && (
                                                                <p className="text-[11px] text-slate-500">
                                                                    +{' '}
                                                                    {item.complements
                                                                        .map((c) => c.name)
                                                                        .join(', ')}
                                                                </p>
                                                            )}
                                                            <p className="text-[10px] font-bold text-purple-700 tabular-nums">
                                                                {formatBRL(item.unit_price * item.quantity)}
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeItem(item.lineKey)}
                                                            className="p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                                                            title="Remover item"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>

                                                    <div className="flex items-center justify-end gap-2">
                                                        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => updateQty(item.lineKey, -1)}
                                                                className="grid h-5 w-5 place-items-center rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                                                            >
                                                                <Minus className="w-3 h-3" />
                                                            </button>
                                                            <span className="w-5 text-center text-xs font-bold text-slate-900 tabular-nums">
                                                                {item.quantity}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => updateQty(item.lineKey, 1)}
                                                                className="grid h-5 w-5 place-items-center rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                                                            >
                                                                <Plus className="w-3 h-3" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </AnimatePresence>
                                    </div>

                                    <div>
                                        <textarea
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder="Observação geral da rodada para a cozinha..."
                                            rows={2}
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-purple-500 focus:outline-none transition"
                                        />
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-sm">
                                        <span className="font-semibold text-slate-600">Subtotal da rodada</span>
                                        <span className="font-extrabold text-slate-900 tabular-nums">
                                            {formatBRL(roundSubtotal)}
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={sending || items.length === 0}
                                        onClick={submitRound}
                                        style={{ backgroundColor: 'var(--brand-primary)' }}
                                        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold text-white shadow-xs transition hover:opacity-95 active:scale-[0.98] disabled:opacity-50"
                                    >
                                        {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                        {sending
                                            ? 'Enviando para a cozinha...'
                                            : `Enviar para Cozinha (${totalItemsInRound})`}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <Modal
                open={!!errorModalMessage}
                onClose={() => setErrorModalMessage(null)}
                title="Aviso"
                subtitle="Confira a mensagem abaixo"
                maxWidth="md"
            >
                <div className="flex flex-col items-center text-center">
                    <div className="mb-4 grid h-20 w-20 place-items-center rounded-full border-4 border-rose-500/20 bg-rose-500/10 shadow-[0_0_35px_rgba(244,63,94,0.16)]">
                        <div className="grid h-14 w-14 place-items-center rounded-full border border-rose-400/40 bg-rose-500/15">
                            <CircleAlert className="h-8 w-8 text-rose-400" strokeWidth={2.2} />
                        </div>
                    </div>
                    <p role="alert" className="max-w-sm text-sm font-medium leading-relaxed text-slate-200">
                        {errorModalMessage}
                    </p>
                    <button
                        type="button"
                        onClick={() => setErrorModalMessage(null)}
                        className="mt-6 w-full rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-400/60"
                    >
                        Entendi
                    </button>
                </div>
            </Modal>

            {/* Modal de Complementos */}
            {complementProduct && (
                <ProductComplementsModal
                    product={complementProduct}
                    onClose={() => setComplementProduct(null)}
                    onConfirm={(selected) => {
                        addItemToRound(complementProduct, selected);
                        setComplementProduct(null);
                    }}
                />
            )}

            {/* Modal Centralizado de Fechar Conta */}
            <Modal
                open={closeModalOpen}
                onClose={() => {
                    if (!closing) setCloseModalOpen(false);
                }}
                title={`Fechar Conta • ${session.restaurant_table.name}`}
                subtitle={`Comanda #${session.id} • ${session.party_size} pessoa(s) na mesa`}
                maxWidth="xl"
            >
                <form onSubmit={handleCloseSession} className="space-y-5">
                    {(closeErrors.length > 0 || flash?.error) && (
                        <div className="flex items-start gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                            <div className="space-y-1">
                                {closeErrors.map((err, i) => (
                                    <p key={i} className="font-medium">
                                        {err}
                                    </p>
                                ))}
                                {flash?.error && <p className="font-medium">{flash.error}</p>}
                            </div>
                        </div>
                    )}

                    {/* Resumo e Ajustes (Desconto / Gorjeta) */}
                    <div className="rounded-2xl border border-white/10 bg-slate-800/60 p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Total a Pagar
                                </p>
                                <p className="text-2xl font-extrabold text-emerald-400 tabular-nums">
                                    {formatBRL(totalWithTip)}
                                </p>
                            </div>
                            <div className="text-right text-xs text-slate-400 space-y-0.5">
                                <p>
                                    Subtotal:{' '}
                                    <span className="font-semibold text-slate-200 tabular-nums">
                                        {formatBRL(sessionTotal)}
                                    </span>
                                </p>
                                {discount > 0 && (
                                    <p className="text-emerald-400">
                                        Desconto: - {formatBRL(discount)}
                                    </p>
                                )}
                                {tip > 0 && (
                                    <p className="text-amber-300">
                                        Gorjeta: + {formatBRL(tip)}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
                            <div>
                                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                                    Desconto (R$)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    max={sessionTotal}
                                    step="0.01"
                                    value={discount}
                                    onChange={(e) => handleDiscountChange(Number(e.target.value) || 0)}
                                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none tabular-nums"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                                    Gorjeta / Taxa de Serviço (R$)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={tip}
                                    onChange={(e) => handleTipChange(Number(e.target.value) || 0)}
                                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none tabular-nums"
                                />
                            </div>
                        </div>
                    </div>

                    {pointPaymentEnabled && (
                        <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3 text-sm font-semibold text-sky-100">
                            O total da conta será enviado para a maquininha Mercado Pago associada ao salão.
                        </div>
                    )}

                    {/* Divisão de Pagamento */}
                    <div className={`space-y-3 ${pointPaymentEnabled ? 'hidden' : ''}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <Users className="h-4 w-4 text-emerald-400" />
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                                    Dividir Conta ({payments.length}{' '}
                                    {payments.length === 1 ? 'pagamento' : 'pagamentos'})
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                {[1, 2, 3, 4].map((qty) => (
                                    <button
                                        key={qty}
                                        type="button"
                                        onClick={() => updateSplitCount(qty)}
                                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                                            payments.length === qty
                                                ? 'bg-emerald-600 text-white shadow-xs'
                                                : 'border border-white/10 bg-slate-800 text-slate-300 hover:bg-slate-700'
                                        }`}
                                    >
                                        {qty === 1 ? '1x' : `${qty}x`}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => updateSplitCount(payments.length + 1)}
                                    disabled={payments.length >= 12}
                                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Pessoa
                                </button>
                                {payments.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={() => updateSplitCount(payments.length)}
                                        title="Dividir igualmente entre todos"
                                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                                    >
                                        <Equal className="h-3.5 w-3.5" />
                                        Igualar
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            {payments.map((payment, index) => {
                                const paymentAmt = Number(payment.amount) || 0;
                                const isCash = payment.method === 'dinheiro';
                                const hasTypedCash = payment.cashReceived.trim() !== '';
                                const cashReceivedNum = Number(payment.cashReceived) || 0;
                                const changeAmt = isCash && hasTypedCash ? Math.max(0, cashReceivedNum - paymentAmt) : 0;
                                const cashMissing = isCash && hasTypedCash && cashReceivedNum < paymentAmt
                                    ? paymentAmt - cashReceivedNum
                                    : 0;

                                return (
                                    <div
                                        key={index}
                                        className="rounded-xl border border-white/10 bg-slate-800/70 p-3.5 space-y-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
                                                <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                                                {payments.length > 1
                                                    ? `Pessoa / Pagamento #${index + 1}`
                                                    : 'Pagamento Único'}
                                            </span>
                                            {payments.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const nextCount = payments.length - 1;
                                                        const amounts = splitEqually(totalWithTip, nextCount);
                                                        setPayments((prev) =>
                                                            prev
                                                                .filter((_, i) => i !== index)
                                                                .map((p, i) => ({ ...p, amount: amounts[i] }))
                                                        );
                                                    }}
                                                    title="Remover este pagamento"
                                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                    Remover
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                                            <div className="sm:col-span-7 grid grid-cols-4 gap-1.5">
                                                {PAYMENT_METHODS.map((m) => {
                                                    const Icon = m.icon;
                                                    const active = payment.method === m.id;
                                                    return (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            onClick={() =>
                                                                setPayments((prev) =>
                                                                    prev.map((p, i) =>
                                                                        i === index
                                                                            ? {
                                                                                  ...p,
                                                                                  method: m.id,
                                                                                  cashReceived:
                                                                                      m.id === 'dinheiro'
                                                                                          ? p.cashReceived
                                                                                          : '',
                                                                              }
                                                                            : p
                                                                    )
                                                                )
                                                            }
                                                            className={`flex flex-col items-center justify-center gap-1 rounded-xl border py-2 px-1.5 text-[11px] font-bold transition cursor-pointer ${
                                                                active
                                                                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                                                                    : 'border-white/10 bg-slate-900/70 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                                                            }`}
                                                        >
                                                            <Icon className="h-3.5 w-3.5" />
                                                            {m.label}
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            <div className="sm:col-span-5">
                                                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                    Valor a Pagar (R$)
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="0.01"
                                                    required
                                                    value={payment.amount}
                                                    onChange={(e) => {
                                                        setCloseErrors([]);
                                                        setPayments((prev) =>
                                                            rebalancePayments(
                                                                prev,
                                                                index,
                                                                e.target.value,
                                                                totalWithTip
                                                            )
                                                        );
                                                    }}
                                                    placeholder="0,00"
                                                    className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 text-sm font-bold text-white focus:border-emerald-500 focus:outline-none tabular-nums"
                                                />
                                            </div>
                                        </div>

                                        {isCash && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                                                        Valor Recebido em Dinheiro (R$)
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="0.01"
                                                        value={payment.cashReceived}
                                                        onChange={(e) => {
                                                            setCloseErrors([]);
                                                            setPayments((prev) =>
                                                                prev.map((p, i) =>
                                                                    i === index
                                                                        ? { ...p, cashReceived: e.target.value }
                                                                        : p
                                                                )
                                                            );
                                                        }}
                                                        placeholder={paymentAmt > 0 ? paymentAmt.toFixed(2) : '0.00'}
                                                        className="w-full rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 text-sm font-bold text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none tabular-nums"
                                                    />
                                                </div>

                                                <div className="flex flex-col justify-center rounded-xl border border-white/10 bg-slate-900/70 px-3.5 py-2">
                                                    {cashMissing > 0 ? (
                                                        <>
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400">
                                                                Valor insuficiente
                                                            </span>
                                                            <span className="text-base font-extrabold text-rose-400 tabular-nums">
                                                                Faltam {formatBRL(cashMissing)}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                                Troco a devolver
                                                            </span>
                                                            <span className="text-base font-extrabold text-emerald-400 tabular-nums">
                                                                {formatBRL(changeAmt)}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {remainingToPay > 0.01 && (
                        <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs font-bold text-amber-300">
                            <span>Falta lançar para fechar a conta</span>
                            <span className="tabular-nums">{formatBRL(remainingToPay)}</span>
                        </div>
                    )}

                    <div className="flex gap-2.5 pt-1">
                        <button
                            type="button"
                            disabled={closing}
                            onClick={() => setCloseModalOpen(false)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-rose-700 transition disabled:opacity-50 cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={closing || (totalWithTip > 0 && remainingToPay > 0.01)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer"
                        >
                            {closing ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Check className="w-4 h-4" />
                            )}
                            {closing ? 'Enviando...' : pointPayment.transactionId ? 'Ver pagamento' : pointPaymentEnabled ? 'Enviar para a maquininha' : 'Confirmar e Fechar'}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={partySizeModalOpen}
                onClose={() => setPartySizeModalOpen(false)}
                title="Quantidade de pessoas"
                subtitle={`Comanda #${session.id} • ${session.restaurant_table.name}`}
                maxWidth="md"
            >
                <form onSubmit={updatePartySize} className="space-y-4">
                    <label className="block space-y-1.5">
                        <span className="text-sm font-semibold text-slate-700">Pessoas na mesa</span>
                        <input
                            type="number"
                            min={1}
                            step={1}
                            required
                            autoFocus
                            value={partySizeInput}
                            onChange={(event) => setPartySizeInput(event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-lg font-bold text-slate-900 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                        />
                    </label>
                    <p className="text-xs text-slate-500">
                        Você pode atualizar esse número novamente se mais pessoas chegarem.
                    </p>
                    {partySizeError && (
                        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700">
                            {partySizeError}
                        </p>
                    )}
                    <div className="flex w-full flex-col-reverse gap-2">
                        <button
                            type="button"
                            onClick={() => setPartySizeModalOpen(false)}
                            disabled={updatingPartySize}
                            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={updatingPartySize}
                            className="w-full rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50 cursor-pointer"
                        >
                            Salvar
                        </button>
                    </div>
                </form>
            </Modal>

            <PointPaymentModal
                open={pointPayment.open}
                transactionId={pointPayment.transactionId}
                orderCode={pointPayment.orderCode}
                amount={pointPayment.amount}
                onClose={() => setPointPayment((current) => ({ ...current, open: false }))}
                onCancelled={() => {
                    setPointPayment({ open: false, transactionId: null, orderCode: null, amount: 0 });
                    setClosing(false);
                }}
                onPaid={() => {
                    setPointPayment((current) => ({ ...current, open: false }));
                    setCloseModalOpen(false);
                    router.reload({ only: ['session'] });
                }}
            />

            <ThermalReceiptModal
                open={!!thermalReceipt}
                onClose={() => setThermalReceipt(null)}
                receipt={thermalReceipt}
            />
        </AppLayout>
    );
}
