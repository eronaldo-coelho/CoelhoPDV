import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import PixPaymentModal from '../../components/PixPaymentModal';
import PointPaymentModal from '../../components/PointPaymentModal';
import Modal from '../../components/Modal';
import OrderPrintModal, { type PrintableOrder } from '../../components/OrderPrintModal';
import CouponInput, { type AppliedCouponInfo, type AvailableCouponOption } from '../../components/CouponInput';
import ProductComplementsModal, {
    type ModalProduct,
    type SelectedComplementResult,
} from '../../components/ProductComplementsModal';
import { maskDocument } from '../../lib/masks';
import {
    Search,
    Plus,
    Minus,
    Trash2,
    Package,
    CheckCircle2,
    CreditCard,
    Banknote,
    QrCode,
    ShoppingBag,
    User,
    AlertCircle,
    AlertTriangle,
    Clock,
    X,
    Ticket,
} from 'lucide-react';

interface Category {
    id: number;
    name: string;
}

interface Product extends ModalProduct {
    category_id: number | null;
    barcode?: string | null;
    stock_quantity: number;
    track_stock: boolean;
    images?: Array<{ id: number; image_url: string; sort_order: number }>;
}

interface Customer {
    id: number;
    name: string;
    phone?: string | null;
}

interface CartItem {
    lineKey: string;
    product: Product;
    quantity: number;
    unit_price: number;
    complements: SelectedComplementResult[];
}

interface PosProps {
    products: Product[];
    categories: Category[];
    customers: Customer[];
    pixAutomaticEnabled?: boolean;
    pointPaymentEnabled?: boolean;
    availableCoupons?: AvailableCouponOption[];
    storeHours?: {
        is_open_now: boolean;
        enforce_opening_hours: boolean;
        opening_hours: Record<string, any> | null;
    };
}

const formatBRL = (value: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const buildLineKey = (productId: number, complements: SelectedComplementResult[] = []) => {
    if (complements.length === 0) return String(productId);
    const sortedIds = complements.map((complement) => complement.id).sort((a, b) => a - b);
    return `${productId}__${sortedIds.join('|')}`;
};

export default function PosIndex({
    products,
    categories,
    customers,
    pixAutomaticEnabled = false,
    pointPaymentEnabled = false,
    availableCoupons = [],
    storeHours,
}: PosProps) {
    const { errors } = usePage<{
        errors?: Record<string, string>;
        storeHours?: {
            is_open_now: boolean;
            enforce_opening_hours: boolean;
            opening_hours: Record<string, any> | null;
        };
    }>().props;

    const enforceHours = Boolean(storeHours?.enforce_opening_hours);
    const isOpenNow = storeHours?.is_open_now ?? true;
    const storeClosed = enforceHours && !isOpenNow;

    const primary = 'var(--brand-primary)';

    const searchInputRef = useRef<HTMLInputElement>(null);

    const [search, setSearch] = useState('');
    const [scanFeedback, setScanFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [selectedCat, setSelectedCat] = useState<number | 'all'>('all');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [complementProduct, setComplementProduct] = useState<Product | null>(null);
    const [customerId, setCustomerId] = useState<string>('');
    const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponInfo | null>(null);
    const [paymentMethod, setPaymentMethod] = useState<'pix' | 'dinheiro' | 'credito' | 'debito'>('pix');
    const [amountPaid, setAmountPaid] = useState<string>('');
    const [processing, setProcessing] = useState(false);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);

    const [cpfPromptModal, setCpfPromptModal] = useState<{
        open: boolean;
        name: string;
        cpf: string;
        error: string;
    }>({
        open: false,
        name: '',
        cpf: '',
        error: '',
    });

    const [pixModal, setPixModal] = useState<{
        open: boolean;
        transactionId: number | null;
        orderId: number | null;
        orderCode: string | null;
        amount: number;
        qrCodeBase64: string | null;
        copyPaste: string | null;
    }>({
        open: false,
        transactionId: null,
        orderId: null,
        orderCode: null,
        amount: 0,
        qrCodeBase64: null,
        copyPaste: null,
    });
    const [pointPayment, setPointPayment] = useState<{
        open: boolean;
        transactionId: number | null;
        orderId: number | null;
        orderCode: string | null;
        amount: number;
    }>({ open: false, transactionId: null, orderId: null, orderCode: null, amount: 0 });
    const [pointPaymentItems, setPointPaymentItems] = useState<PrintableOrder['items']>([]);

    const [showReceipt, setShowReceipt] = useState(false);
    const [completedOrder, setCompletedOrder] = useState<PrintableOrder | null>(null);
    const [outOfStockProduct, setOutOfStockProduct] = useState<Product | null>(null);
    const [closedHoursModal, setClosedHoursModal] = useState(false);

    // Tecla '/' foca na busca de produtos
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            const isTyping =
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable;

            if (!isTyping && e.key === '/') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        return products.filter((p) => {
            const matchSearch = !q || p.name.toLowerCase().includes(q);
            const matchCat = selectedCat === 'all' || p.category_id === selectedCat;
            return matchSearch && matchCat;
        });
    }, [products, search, selectedCat]);

    const cartQtyById = useMemo(() => {
        const map = new Map<number, number>();
        cart.forEach((item) => {
            map.set(item.product.id, (map.get(item.product.id) ?? 0) + item.quantity);
        });
        return map;
    }, [cart]);

    const pushCartItem = (
        product: Product,
        complements: SelectedComplementResult[],
        unitPrice: number
    ) => {
        const existingQty = cartQtyById.get(product.id) ?? 0;
        if (product.track_stock && (product.stock_quantity <= 0 || existingQty + 1 > product.stock_quantity)) {
            setOutOfStockProduct(product);
            return;
        }

        const lineKey = buildLineKey(product.id, complements);
        setCart((prev) => {
            const current = prev.find((item) => item.lineKey === lineKey);
            if (current) {
                return prev.map((i) =>
                    i.lineKey === lineKey ? { ...i, quantity: i.quantity + 1 } : i
                );
            }
            return [...prev, { lineKey, product, quantity: 1, unit_price: unitPrice, complements }];
        });
    };

    const addToCart = (product: Product) => {
        if (storeClosed) {
            setClosedHoursModal(true);
            return;
        }
        setCheckoutError(null);
        const existingQty = cartQtyById.get(product.id) ?? 0;

        if (product.track_stock && (product.stock_quantity <= 0 || existingQty + 1 > product.stock_quantity)) {
            setOutOfStockProduct(product);
            return;
        }

        if (product.complement_groups?.length) {
            setComplementProduct(product);
            return;
        }

        pushCartItem(product, [], product.price);
    };

    const handleBarcodeScan = (value: string) => {
        const code = value.trim().toLocaleLowerCase();
        if (!code) return;

        const product = products.find((item) => item.barcode?.trim().toLocaleLowerCase() === code);
        if (!product) {
            setScanFeedback({ type: 'error', message: 'Código não localizado. Confira os resultados da busca.' });
            return;
        }

        addToCart(product);
        setScanFeedback({
            type: 'success',
            message: product.complement_groups?.length
                ? `${product.name} reconhecido. Selecione os complementos para incluir.`
                : `${product.name} adicionado ao pedido.`,
        });
        setSearch('');
        searchInputRef.current?.focus();
    };

    const handleProductSearchSubmit = () => {
        const query = search.trim().toLocaleLowerCase();
        if (!query) return;

        const barcodeProduct = products.find((product) => product.barcode?.trim().toLocaleLowerCase() === query);
        if (barcodeProduct) {
            handleBarcodeScan(search);
            return;
        }

        if (filteredProducts.length === 1) {
            addToCart(filteredProducts[0]);
            setSearch('');
            searchInputRef.current?.focus();
        }
    };

    useEffect(() => {
        searchInputRef.current?.focus();
    }, []);

    useEffect(() => {
        if (complementProduct) return;

        let scanBuffer = '';
        let lastCharacterAt = 0;

        const onScannerKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement;
            const isEditable =
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable;

            if (event.key === 'Enter') {
                if (!isEditable && scanBuffer.length >= 6) {
                    const matchedProduct = products.find(
                        (product) => product.barcode?.trim().toLocaleLowerCase() === scanBuffer.toLocaleLowerCase()
                    );

                    if (matchedProduct) {
                        event.preventDefault();
                        addToCart(matchedProduct);
                        setScanFeedback({
                            type: 'success',
                            message: matchedProduct.complement_groups?.length
                                ? `${matchedProduct.name} reconhecido. Selecione os complementos para incluir.`
                                : `${matchedProduct.name} adicionado ao pedido.`,
                        });
                        searchInputRef.current?.focus();
                    }
                }

                scanBuffer = '';
                return;
            }

            if (isEditable || event.ctrlKey || event.altKey || event.metaKey || event.key.length !== 1) {
                scanBuffer = '';
                return;
            }

            const now = performance.now();
            if (now - lastCharacterAt > 100) {
                scanBuffer = '';
            }
            scanBuffer += event.key;
            lastCharacterAt = now;
        };

        window.addEventListener('keydown', onScannerKeyDown, true);
        return () => window.removeEventListener('keydown', onScannerKeyDown, true);
    }, [products, cartQtyById, complementProduct]);

    const updateQty = (lineKey: string, delta: number) => {
        if (delta > 0) {
            const item = cart.find((cartItem) => cartItem.lineKey === lineKey);
            const productQty = item ? cartQtyById.get(item.product.id) ?? 0 : 0;
            if (item && item.product.track_stock && productQty + delta > item.product.stock_quantity) {
                setOutOfStockProduct(item.product);
                return;
            }
        }

        setCart((prev) =>
            prev
                .map((i) =>
                    i.lineKey === lineKey ? { ...i, quantity: i.quantity + delta } : i
                )
                .filter((i) => i.quantity > 0)
        );
    };

    const totalItems = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity, 0),
        [cart]
    );

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
        [cart]
    );

    useEffect(() => {
        if (subtotal <= 0 && appliedCoupon) {
            setAppliedCoupon(null);
        }
    }, [subtotal, appliedCoupon]);

    const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
    const total = Math.max(0, subtotal - discount);

    const paidNum = Math.round((parseFloat(amountPaid || '0') || 0) * 100) / 100;
    const totalInCents = Math.round(total * 100);
    const paidInCents = Math.round(paidNum * 100);
    const amountDue = Math.max(totalInCents - paidInCents, 0) / 100;
    const change = paymentMethod === 'dinheiro' && paidInCents > totalInCents
        ? (paidInCents - totalInCents) / 100
        : 0;
    const insufficientPayment = !pointPaymentEnabled && paymentMethod === 'dinheiro' && paidInCents < totalInCents;

    const submitAsaasPix = async (extra?: { customer_name?: string; customer_cpf?: string }) => {
        try {
            const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
            const csrf = match ? decodeURIComponent(match[1]) : '';
            const res = await fetch('/asaas/pix', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    channel: 'pdv',
                    customer_id: customerId ? Number(customerId) : null,
                    customer_name: extra?.customer_name,
                    customer_cpf: extra?.customer_cpf,
                    coupon_code: appliedCoupon?.code || null,
                    discount,
                    items: cart.map((i) => ({
                        product_id: i.product.id,
                        quantity: i.quantity,
                        complements: i.complements.map((complement) => ({ id: complement.id })),
                    })),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                if (data.requires_customer_cpf) {
                    const selectedCustomer = customers.find((c) => String(c.id) === customerId);
                    setCpfPromptModal({
                        open: true,
                        name: extra?.customer_name || selectedCustomer?.name || '',
                        cpf: extra?.customer_cpf || '',
                        error: '',
                    });
                    setProcessing(false);
                    return;
                }
                setCheckoutError(data.error || data.message || 'Não foi possível gerar a cobrança Pix.');
                setProcessing(false);
                return;
            }
            setCpfPromptModal({ open: false, name: '', cpf: '', error: '' });
            setPixModal({
                open: true,
                transactionId: data.transaction_id,
                orderId: data.order_id,
                orderCode: data.order_code,
                amount: Number(data.amount),
                qrCodeBase64: data.qr_code_base64,
                copyPaste: data.copy_paste,
            });
            setProcessing(false);
        } catch {
            setCheckoutError('Falha de comunicação ao gerar o QR Code Pix.');
            setProcessing(false);
        }
    };

    const submitPointPayment = async () => {
        const saleItems = cart.map((item) => ({
            product_name: item.product.name,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total_price: item.unit_price * item.quantity,
            complements: item.complements.map((complement) => ({ name: complement.name })),
        }));
        setPointPaymentItems(saleItems);

        try {
            const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
            const csrf = match ? decodeURIComponent(match[1]) : '';
            const response = await fetch('/pdv/orders/point-payment', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    customer_id: customerId ? Number(customerId) : null,
                    coupon_code: appliedCoupon?.code || null,
                    discount,
                    items: cart.map((item) => ({
                        product_id: item.product.id,
                        quantity: item.quantity,
                        complements: item.complements.map((complement) => ({ id: complement.id })),
                    })),
                }),
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Não foi possível enviar o pedido à maquininha.');

            setPointPayment({
                open: true,
                transactionId: result.transaction_id,
                orderId: result.order_id,
                orderCode: result.order_code,
                amount: Number(result.amount),
            });
        } catch (paymentError) {
            setCheckoutError(paymentError instanceof Error ? paymentError.message : 'Não foi possível iniciar o pagamento na maquininha.');
        } finally {
            setProcessing(false);
        }
    };

    const finalizeSale = async () => {
        if (storeClosed) {
            setClosedHoursModal(true);
            return;
        }
        if (cart.length === 0 || processing || insufficientPayment) return;
        if (pointPayment.transactionId) {
            setPointPayment((current) => ({ ...current, open: true }));
            return;
        }
        setCheckoutError(null);
        setProcessing(true);

        if (pointPaymentEnabled) {
            await submitPointPayment();
            return;
        }

        if (paymentMethod === 'pix' && pixAutomaticEnabled) {
            await submitAsaasPix();
            return;
        }

        router.post(
            '/pdv/orders',
            {
                channel: 'pdv',
                customer_id: customerId ? Number(customerId) : null,
                payment_method: paymentMethod,
                coupon_code: appliedCoupon?.code || null,
                discount,
                amount_paid: paymentMethod === 'dinheiro' ? paidNum : total,
                items: cart.map((i) => ({
                    product_id: i.product.id,
                    quantity: i.quantity,
                    complements: i.complements.map((complement) => ({ id: complement.id })),
                })),
            },
            {
                onSuccess: (page) => {
                    const lastOrder = (page.props as {
                        flash?: { lastOrder?: PrintableOrder };
                    }).flash?.lastOrder;

                    if (lastOrder) {
                        setCompletedOrder(lastOrder);
                        setShowReceipt(true);
                    }
                },
                onError: () => {
                    setCheckoutError('Não foi possível registrar a venda. Verifique os dados e tente novamente.');
                },
                onFinish: () => setProcessing(false),
            }
        );
    };

    const startNewSale = () => {
        setShowReceipt(false);
        setCompletedOrder(null);
        setCart([]);
        setAmountPaid('');
        setCustomerId('');
        setAppliedCoupon(null);
        setCheckoutError(null);
    };

    const paymentOptions = [
        { id: 'pix', label: 'PIX', icon: QrCode },
        { id: 'dinheiro', label: 'Dinheiro', icon: Banknote },
        { id: 'credito', label: 'Crédito', icon: CreditCard },
        { id: 'debito', label: 'Débito', icon: CreditCard },
    ] as const;

    const quickCashValues = useMemo(() => {
        const base = Math.ceil(total);
        const candidates = [total, base, base + 10, base + 20, base + 50].filter(
            (v, idx, arr) => v >= total && v > 0 && arr.findIndex((x) => Math.abs(x - v) < 0.001) === idx
        );
        return candidates.slice(0, 4);
    }, [total]);

    return (
        <AppLayout title="Frente de Caixa (PDV)">
            <Head title="PDV - CoelhoPDV" />

            {storeClosed && (
                <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 mb-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="font-bold text-rose-900 text-sm">Loja Fora do Horário de Funcionamento</h3>
                            <p className="text-sm text-rose-700 mt-0.5">
                                Vendas estão temporariamente bloqueadas porque a loja está fora do horário de atendimento configurado. Configure os horários em Minha Loja ou aguarde o horário de abertura.
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={() => setClosedHoursModal(true)}
                        className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
                    >
                        <Clock className="w-3 h-3" /> Ver Horários
                    </button>
                </div>
            )}
            <div className="w-full max-w-none h-[calc(100dvh-7rem)] min-h-[28rem] max-h-[60rem] grid grid-cols-1 grid-rows-[minmax(0,0.7fr)_minmax(0,1.3fr)] xl:h-[calc(100dvh-7rem)] xl:max-h-none xl:grid-cols-12 xl:grid-rows-1 gap-3 xl:gap-4 xl:items-stretch overflow-hidden">
                {/* Catálogo de Produtos */}
                <div className="min-w-0 min-h-0 flex flex-col xl:col-span-8 2xl:col-span-9">
                    <div className="min-h-0 flex-1 flex flex-col gap-2 sm:gap-3 rounded-2xl border border-slate-200/90 bg-white p-2.5 sm:p-3 shadow-xs">
                    {/* Busca por nome ou código de barras */}
                    <div className="rounded-xl p-0">
                        <div className="flex items-center gap-3">
                        <div className="relative flex-1 min-w-0">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                inputMode="search"
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setScanFeedback(null);
                                }}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        event.preventDefault();
                                        handleProductSearchSubmit();
                                    }
                                }}
                                placeholder="Buscar por nome ou bipar código de barras..."
                                aria-label="Buscar produto por nome ou código de barras"
                                className="w-full pl-10 pr-9 py-2.5 sm:py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 outline-none text-[clamp(0.8rem,1vw,0.9rem)] text-slate-900"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        setScanFeedback(null);
                                        searchInputRef.current?.focus();
                                    }}
                                    aria-label="Limpar busca"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        <span className="hidden sm:inline text-xs font-medium text-slate-400 pr-1 tabular-nums">
                            {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'itens'}
                        </span>
                        <details className="relative shrink-0">
                            <summary
                                className={`flex min-h-10 cursor-pointer list-none items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors ${
                                    appliedCoupon
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                            >
                                <Ticket className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">{appliedCoupon ? appliedCoupon.code : 'Cupom'}</span>
                            </summary>
                            <div className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,80vw)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                                <CouponInput
                                    subtotal={subtotal}
                                    channel="pdv"
                                    customerId={customerId ? Number(customerId) : null}
                                    appliedCoupon={appliedCoupon}
                                    availableCoupons={availableCoupons}
                                    onApply={setAppliedCoupon}
                                />
                            </div>
                        </details>
                        </div>
                        {scanFeedback && (
                            <p
                                role="status"
                                className={`mt-1 px-1 text-[11px] font-semibold ${scanFeedback.type === 'success' ? 'text-emerald-700' : 'text-rose-600'}`}
                            >
                                {scanFeedback.message}
                            </p>
                        )}
                    </div>

                    {/* Categorias */}
                    <div className="flex gap-2 overflow-x-auto pb-1">
                        <button
                            type="button"
                            onClick={() => setSelectedCat('all')}
                            style={selectedCat === 'all' ? { backgroundColor: primary } : undefined}
                            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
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
                                    style={active ? { backgroundColor: primary } : undefined}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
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

                    {/* Grid de Produtos */}
                    {filteredProducts.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center text-sm text-slate-500">
                            Nenhum produto encontrado com o filtro atual.
                        </div>
                    ) : (
                        <div className="min-h-0 flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 content-start items-stretch gap-2 overflow-y-auto pr-1">
                            {filteredProducts.map((product) => {
                                const inCartQty = cartQtyById.get(product.id) ?? 0;
                                const isSoldOut = product.track_stock && product.stock_quantity <= 0;
                                const primaryImageUrl = product.images?.[0]?.image_url || product.image_url;

                                return (
                                    <button
                                        key={product.id}
                                        type="button"
                                        onClick={() => addToCart(product)}
                                        className={`relative h-[clamp(10rem,25vh,14rem)] w-full bg-white rounded-2xl border transition-all overflow-hidden text-left flex flex-col cursor-pointer active:scale-[0.98] group ${
                                            inCartQty > 0
                                                ? 'border-blue-500 ring-2 ring-blue-500/15'
                                                : 'border-slate-200/90 hover:border-slate-300 hover:shadow-sm'
                                        } ${isSoldOut ? 'opacity-65' : ''}`}
                                    >
                                        {inCartQty > 0 && (
                                            <span
                                                style={{ backgroundColor: primary }}
                                                className="absolute top-2 right-2 z-10 px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white shadow-xs tabular-nums"
                                            >
                                                {inCartQty}x
                                            </span>
                                        )}

                                        <div className="h-20 sm:h-24 w-full shrink-0 bg-slate-100 flex items-center justify-center overflow-hidden">
                                            {primaryImageUrl ? (
                                                <img
                                                    src={primaryImageUrl}
                                                    alt={product.name}
                                                    className="w-full h-full object-cover group-hover:scale-103 transition-transform"
                                                />
                                            ) : (
                                                <Package className="w-8 h-8 text-slate-300" />
                                            )}
                                        </div>

                                        <div className="p-3 flex-1 min-h-0 flex flex-col justify-between w-full gap-1.5">
                                            <div>
                                                <p className="font-bold text-slate-800 text-[clamp(0.75rem,1vw,0.875rem)] line-clamp-2 leading-snug">
                                                    {product.name}
                                                </p>
                                                {product.complement_groups?.length ? (
                                                    <span className="text-[10px] font-semibold text-slate-400 mt-0.5 block">
                                                        Toque para personalizar
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div className="flex items-baseline justify-between gap-2">
                                                <p
                                                    className="text-[clamp(0.875rem,1.3vw,1rem)] font-extrabold tabular-nums"
                                                    style={{ color: primary }}
                                                >
                                                    {formatBRL(product.price)}
                                                </p>
                                                {product.track_stock && (
                                                    <span
                                                        className={`text-[10px] font-semibold tabular-nums ${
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
                    </div>
                </div>

                {/* Pedido e fechamento no painel lateral */}
                <div className="min-h-0 xl:h-full xl:col-span-4 2xl:col-span-3 flex flex-col overflow-hidden bg-white rounded-2xl shadow-xl shadow-slate-900/8 border border-slate-200 p-2.5 sm:p-3 xl:p-4 gap-2">
                    <div className="shrink-0 flex items-center justify-between border-b border-slate-100 pb-2">
                        <div className="flex items-center gap-2">
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-blue-50">
                                <ShoppingBag className="w-5 h-5" style={{ color: primary }} />
                            </div>
                            <h2 className="font-extrabold text-slate-900 text-[clamp(0.9rem,1.2vw,1.125rem)] tabular-nums">
                                Itens do Pedido ({totalItems})
                            </h2>
                        </div>
                        {cart.length > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setCart([]);
                                    setAmountPaid('');
                                    setCheckoutError(null);
                                }}
                                className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                            >
                                Limpar
                            </button>
                        )}
                    </div>

                    {cart.length === 0 ? (
                        <div className="min-h-0 flex-1 flex flex-col items-center justify-center px-4 text-center text-slate-400 text-sm border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                            <ShoppingBag className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                            Adicione produtos pela busca ou pelo leitor.
                        </div>
                    ) : (
                        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
                            {cart.map((item) => (
                                <div
                                    key={item.lineKey}
                                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-slate-800 text-sm truncate">
                                            {item.product.name}
                                        </p>
                                        <p className="text-xs text-slate-500 tabular-nums">
                                            {formatBRL(item.unit_price)} × {item.quantity} ={' '}
                                            <strong className="text-slate-700">
                                                {formatBRL(item.unit_price * item.quantity)}
                                            </strong>
                                        </p>
                                        {item.complements.map((complement) => (
                                            <p key={complement.id} className="mt-1 text-[11px] text-slate-500">
                                                + {complement.name}
                                                {complement.price > 0 ? ` (${formatBRL(complement.price)})` : ''}
                                            </p>
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => updateQty(item.lineKey, -1)}
                                            aria-label="Diminuir quantidade"
                                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                                        >
                                            <Minus className="w-3.5 h-3.5" />
                                        </button>
                                        <span className="w-6 text-center text-sm font-bold tabular-nums">
                                            {item.quantity}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => updateQty(item.lineKey, 1)}
                                            aria-label="Aumentar quantidade"
                                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                                        >
                                            <Plus className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => updateQty(item.lineKey, -item.quantity)}
                                            aria-label="Remover item"
                                            className="w-7 h-7 rounded-lg text-rose-500 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="min-h-0 max-h-[30%] shrink-0 overflow-y-auto space-y-2">
                    {/* Cliente */}
                    <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                            id="pdv-customer"
                            value={customerId}
                            onChange={(e) => setCustomerId(e.target.value)}
                            aria-label="Selecionar cliente"
                            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-[clamp(0.75rem,1vw,0.875rem)] text-slate-800 bg-slate-50/50 focus:bg-white focus:border-blue-600 outline-none"
                        >
                            <option value="">Cliente Balcão · selecionar cliente</option>
                            {customers.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} {c.phone ? `• ${c.phone}` : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Forma de Pagamento */}
                    {pointPaymentEnabled ? (
                        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900">
                            Pagamento na maquininha
                        </div>
                    ) : (
                        <div>
                            <div className="grid grid-cols-4 gap-1.5">
                                {paymentOptions.map((opt) => {
                                    const Icon = opt.icon;
                                    const active = paymentMethod === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            onClick={() => {
                                                setPaymentMethod(opt.id);
                                                setCheckoutError(null);
                                            }}
                                            style={active ? { borderColor: primary, color: primary, backgroundColor: `${primary}0d` } : undefined}
                                            className={`min-h-10 py-2 px-1 rounded-lg border-2 text-[clamp(0.625rem,0.85vw,0.75rem)] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 cursor-pointer transition-all ${active ? '' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                                        >
                                            <Icon className="w-3.5 h-3.5 shrink-0" />
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {checkoutError && (
                        <div
                            role="alert"
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 flex items-start gap-2"
                        >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{checkoutError}</span>
                        </div>
                    )}

                    {/* Totais e Finalização */}
                    </div>
                    <div className="shrink-0 border-t border-slate-200 pt-2 space-y-2">
                        {!pointPaymentEnabled && paymentMethod === 'dinheiro' && (
                            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 space-y-1">
                                <div className="flex items-center gap-2">
                                    <label htmlFor="pdv-amount-paid" className="sr-only">
                                        Valor recebido em dinheiro
                                    </label>
                                    <input
                                        id="pdv-amount-paid"
                                        type="number"
                                        step="0.01"
                                        min={0}
                                        value={amountPaid}
                                        onChange={(e) => setAmountPaid(e.target.value)}
                                        placeholder={`Valor recebido · ${formatBRL(total)}`}
                                        aria-label="Valor recebido em dinheiro"
                                        className="min-w-0 flex-1 px-2.5 py-1.5 rounded-md border border-slate-200 text-sm font-bold text-slate-900 bg-white focus:border-blue-600 outline-none tabular-nums"
                                    />
                                    {paidNum > 0 && paidInCents >= totalInCents && (
                                        <span className="shrink-0 text-xs font-extrabold text-emerald-600 tabular-nums">
                                            Troco: {formatBRL(change)}
                                        </span>
                                    )}
                                </div>
                                {total > 0 && quickCashValues.length > 0 && (
                                    <div className="flex gap-1 overflow-x-auto">
                                        {quickCashValues.map((val, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setAmountPaid(val.toFixed(2))}
                                                className="shrink-0 px-2 py-1 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700 cursor-pointer tabular-nums"
                                            >
                                                {idx === 0 && Math.abs(val - total) < 0.001
                                                    ? 'Exato'
                                                    : formatBRL(val)}
                                            </button>
                                        ))}
                                    </div>
                                )}
                                {insufficientPayment && cart.length > 0 && (
                                    <p role="alert" className="text-xs font-semibold text-rose-600 tabular-nums">
                                        Faltam {formatBRL(amountDue)} para concluir.
                                    </p>
                                )}
                                {errors?.amount_paid && (
                                    <p role="alert" className="text-xs font-semibold text-rose-600">
                                        {errors.amount_paid}
                                    </p>
                                )}
                            </div>
                        )}
                        <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white px-3 py-2 space-y-1">
                            {discount > 0 && (
                                <>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-slate-500">Subtotal</span>
                                        <span className="font-bold text-slate-700 tabular-nums">{formatBRL(subtotal)}</span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs text-emerald-700">
                                        <span className="font-semibold">Desconto</span>
                                        <span className="font-bold tabular-nums">- {formatBRL(discount)}</span>
                                    </div>
                                </>
                            )}
                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/80">
                                <span className="text-sm font-bold text-slate-600">Total</span>
                                <span className="text-[clamp(1.25rem,2vw,1.75rem)] leading-tight font-extrabold text-slate-900 tabular-nums">
                                    {formatBRL(total)}
                                </span>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={finalizeSale}
                            disabled={storeClosed || cart.length === 0 || processing || insufficientPayment}
                            className="action-confirm w-full min-h-11 py-2.5 rounded-xl text-[clamp(0.875rem,1vw,1rem)] font-extrabold shadow-lg active:scale-[0.99] disabled:pointer-events-none cursor-pointer"
                        >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                                {processing
                                    ? 'Finalizando...'
                                    : pointPayment.transactionId
                                    ? 'Ver pagamento na maquininha'
                                    : pointPaymentEnabled
                                    ? 'Enviar para a maquininha'
                                    : paymentMethod === 'pix' && pixAutomaticEnabled
                                    ? 'Gerar Cobrança Pix'
                                    : 'Finalizar Venda'}
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {complementProduct && (
                <ProductComplementsModal
                    product={complementProduct}
                    primaryColor={primary}
                    onClose={() => setComplementProduct(null)}
                    onConfirm={(complements, unitPrice) => {
                        pushCartItem(complementProduct, complements, unitPrice);
                        setComplementProduct(null);
                    }}
                />
            )}

            {/* Modal de Comprovante */}
            <OrderPrintModal
                open={showReceipt && !!completedOrder}
                onClose={startNewSale}
                order={completedOrder}
                primaryColor={primary}
                title="Venda Concluída!"
                closeLabel="Nova Venda"
                autoGenerateKitchenSlip={false}
                printerRole="pdv"
            />

            {/* Modal de Estoque Insuficiente / Zerado */}
            <Modal
                open={outOfStockProduct !== null}
                onClose={() => setOutOfStockProduct(null)}
                title={
                    outOfStockProduct && outOfStockProduct.stock_quantity > 0
                        ? 'Estoque insuficiente'
                        : 'Produto sem estoque'
                }
                maxWidth="md"
            >
                <div className="flex flex-col items-center text-center space-y-4 py-2">
                    <div className="w-14 h-14 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                        <AlertCircle className="w-8 h-8 text-amber-400" />
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed">
                        {outOfStockProduct && outOfStockProduct.stock_quantity > 0 ? (
                            <>
                                <span className="font-bold text-white">{outOfStockProduct.name}</span> tem apenas{' '}
                                <span className="font-bold text-amber-400 tabular-nums">
                                    {outOfStockProduct.stock_quantity}
                                </span>{' '}
                                unidade(s) em estoque.
                            </>
                        ) : (
                            <>
                                <span className="font-bold text-white">{outOfStockProduct?.name}</span> está com estoque zerado.
                            </>
                        )}
                    </p>
                    <button
                        type="button"
                        onClick={() => setOutOfStockProduct(null)}
                        style={{ backgroundColor: primary }}
                        className="px-8 py-2.5 rounded-xl text-white font-bold text-sm cursor-pointer"
                    >
                        OK
                    </button>
                </div>
            </Modal>

            {/* Modal CPF/CNPJ para Pix */}
            <Modal
                open={cpfPromptModal.open}
                onClose={() => setCpfPromptModal((prev) => ({ ...prev, open: false }))}
                title="Dados do Cliente para Pix"
                subtitle="Necessário para emitir a cobrança Pix"
                maxWidth="md"
            >
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        const cleanDoc = cpfPromptModal.cpf.replace(/\D/g, '');
                        if (!cpfPromptModal.name.trim()) {
                            setCpfPromptModal((prev) => ({
                                ...prev,
                                error: 'Informe o nome completo do cliente.',
                            }));
                            return;
                        }
                        if (cleanDoc.length !== 11 && cleanDoc.length !== 14) {
                            setCpfPromptModal((prev) => ({
                                ...prev,
                                error: 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.',
                            }));
                            return;
                        }
                        setProcessing(true);
                        await submitAsaasPix({
                            customer_name: cpfPromptModal.name.trim(),
                            customer_cpf: cleanDoc,
                        });
                    }}
                    className="space-y-4"
                >
                    {cpfPromptModal.error && (
                        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
                            {cpfPromptModal.error}
                        </div>
                    )}
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Nome completo
                        </label>
                        <input
                            type="text"
                            required
                            autoFocus
                            value={cpfPromptModal.name}
                            onChange={(e) =>
                                setCpfPromptModal((prev) => ({ ...prev, name: e.target.value, error: '' }))
                            }
                            placeholder="Ex: João da Silva"
                            className="w-full rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                            CPF ou CNPJ
                        </label>
                        <input
                            type="text"
                            required
                            inputMode="numeric"
                            value={cpfPromptModal.cpf}
                            onChange={(e) => {
                                const digits = e.target.value.replace(/\D/g, '');
                                const docType = digits.length > 11 ? 'cnpj' : 'cpf';
                                setCpfPromptModal((prev) => ({
                                    ...prev,
                                    cpf: maskDocument(digits, docType),
                                    error: '',
                                }));
                            }}
                            placeholder="000.000.000-00"
                            className="w-full rounded-xl border border-white/10 bg-slate-800/80 px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                    </div>
                    <div className="flex justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setCpfPromptModal((prev) => ({ ...prev, open: false }))}
                            className="action-cancel rounded-xl px-4 py-2.5 text-sm cursor-pointer"
                        >
                            <X className="h-4 w-4" />
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="action-confirm rounded-xl px-4 py-2.5 text-sm cursor-pointer"
                        >
                            <QrCode className="h-4 w-4" />
                            {processing ? 'Gerando...' : 'Gerar Pix'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Modal QR Code Pix */}
            <PixPaymentModal
                open={pixModal.open}
                transactionId={pixModal.transactionId}
                orderId={pixModal.orderId}
                orderCode={pixModal.orderCode}
                amount={pixModal.amount}
                qrCodeBase64={pixModal.qrCodeBase64}
                copyPaste={pixModal.copyPaste}
                onClose={() => setPixModal((prev) => ({ ...prev, open: false }))}
                onPaid={(paidOrderId) => {
                    if (paidOrderId === null) return;

                    setPixModal((prev) => ({ ...prev, open: false }));
                    setCompletedOrder({
                        id: paidOrderId,
                        code: pixModal.orderCode ?? String(paidOrderId),
                        total: pixModal.amount,
                        change_amount: 0,
                    });
                    setShowReceipt(true);
                }}
            />

            <PointPaymentModal
                open={pointPayment.open}
                transactionId={pointPayment.transactionId}
                orderCode={pointPayment.orderCode}
                amount={pointPayment.amount}
                onClose={() => setPointPayment((current) => ({ ...current, open: false }))}
                onCancelled={() => {
                    setPointPayment({ open: false, transactionId: null, orderId: null, orderCode: null, amount: 0 });
                    setPointPaymentItems([]);
                    setProcessing(false);
                }}
                onPaid={() => {
                    const completedPointOrder: PrintableOrder = {
                        id: pointPayment.orderId ?? 0,
                        code: pointPayment.orderCode ?? '',
                        total: pointPayment.amount,
                        change_amount: 0,
                        payment_method: 'mercadopago_point',
                        items: pointPaymentItems,
                    };
                    setPointPayment({ open: false, transactionId: null, orderId: null, orderCode: null, amount: 0 });
                    setPointPaymentItems([]);
                    setCompletedOrder(completedPointOrder);
                    setShowReceipt(true);
                }}
            />

            {/* Modal: Loja fechada fora do horário (PDV) */ }
            <Modal
                open={closedHoursModal}
                onClose={() => setClosedHoursModal(false)}
                title="Loja Fora do Horário de Funcionamento"
                maxWidth="md"
            >
                <div className="space-y-3 text-sm">
                    <p className="text-slate-700">
                        O PDV está bloqueado porque a loja está fora do horário de funcionamento configurado. Não é possível registrar vendas no momento.
                    </p>
                    <p className="text-xs text-slate-500">
                        Ajuste os horários em <strong>Minha Loja</strong> ou aguarde o horário de atendimento abrir.
                    </p>
                </div>
                <div className="flex justify-end pt-3">
                    <button
                        type="button"
                        onClick={() => setClosedHoursModal(false)}
                        className="px-4 py-1.5 rounded-xl text-sm bg-slate-100 hover:bg-slate-200 cursor-pointer"
                    >
                        Entendi
                    </button>
                </div>
            </Modal>
        </AppLayout>
    );
}