import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../components/AppLayout';
import PointPaymentModal from '../../components/PointPaymentModal';
import Modal from '../../components/Modal';
import ErrorBoundary from '../../components/ErrorBoundary';
import ProductComplementsModal, {
    type ModalComplementGroup,
    type ModalProduct,
    type SelectedComplementResult,
} from '../../components/ProductComplementsModal';
import CouponInput, { type AppliedCouponInfo, type AvailableCouponOption } from '../../components/CouponInput';
import {
    AlertCircle,
    CheckCircle2,
    CreditCard,
    DollarSign,
    MapPin,
    Minus,
    Navigation,
    Package,
    Plus,
    QrCode,
    Search,
    ShoppingBag,
    Trash2,
    User,
    Wallet,
    Clock,
    X,
} from 'lucide-react';

interface CustomerAddress {
    id: number;
    label: string | null;
    street: string | null;
    number: string | null;
    complement: string | null;
    neighborhood: string | null;
    reference: string | null;
    is_primary: boolean;
}

interface Customer {
    id: number;
    name: string;
    phone: string | null;
    address: string | null;
    neighborhood: string | null;
    addresses?: CustomerAddress[];
}

interface Product extends ModalProduct {
    id: number;
    name: string;
    price: number;
    stock_quantity: number;
    track_stock: boolean;
    badge_color: string | null;
    image_url?: string | null;
    complement_groups?: ModalComplementGroup[];
}

interface NeighborhoodFee {
    neighborhood: string;
    fee: number;
}

interface DeliveryConfig {
    latitude: number | null;
    longitude: number | null;
    max_radius_km: number;
    price_per_km: number;
    neighborhood_fees: NeighborhoodFee[];
}

interface CartItem {
    lineKey: string;
    product: Product;
    quantity: number;
    unit_price: number;
    complements: SelectedComplementResult[];
}

interface Props {
    customers: Customer[];
    products: Product[];
    deliveryConfig: DeliveryConfig;
    availableCoupons?: AvailableCouponOption[];
    pointPaymentEnabled?: boolean;
    storeHours?: {
        is_open_now: boolean;
        enforce_opening_hours: boolean;
        opening_hours: Record<string, any> | null;
    };
}

const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const formatCustomerAddress = (addr: CustomerAddress | null): string => {
    if (!addr) return '';
    const parts = [addr.street, addr.number, addr.complement].filter(Boolean);
    return parts.join(', ');
};

const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const buildLineKey = (productId: number, complements: SelectedComplementResult[] = []) => {
    if (!complements.length) return `${productId}`;
    const sorted = [...complements]
        .map((c) => `${c.id ?? c.name}:${c.price}`)
        .sort()
        .join('|');
    return `${productId}__${sorted}`;
};

export default function DeliveryCreate({ customers = [], products = [], deliveryConfig, availableCoupons = [], pointPaymentEnabled = false, storeHours }: Props) {
    const { errors } = usePage<{
        errors: Record<string, string>;
        storeHours?: {
            is_open_now: boolean;
            enforce_opening_hours: boolean;
            opening_hours: Record<string, any> | null;
        };
    }>().props;
    const primary = 'var(--brand-primary)';

    const enforceHours = Boolean(storeHours?.enforce_opening_hours);
    const isOpenNow = storeHours?.is_open_now ?? true;
    const storeClosed = enforceHours && !isOpenNow;

    const [customerId, setCustomerId] = useState<string>('');
    const [customerAddressId, setCustomerAddressId] = useState<string>('');
    const [deliveryAddress, setDeliveryAddress] = useState('');
    const [deliveryNeighborhood, setDeliveryNeighborhood] = useState('');
    const [paymentMethod, setPaymentMethod] = useState<'pix' | 'credito' | 'debito' | 'dinheiro'>('pix');
    const [deliveryFee, setDeliveryFee] = useState('5.00');
    const [feeSource, setFeeSource] = useState<string>('');
    const [distanceKm, setDistanceKm] = useState<number | null>(null);
    const [outOfRange, setOutOfRange] = useState(false);
    const [calculatingFee, setCalculatingFee] = useState(false);
    const [discount, setDiscount] = useState('0');
    const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponInfo | null>(null);
    const [amountPaid, setAmountPaid] = useState('');
    const [notes, setNotes] = useState('');
    const [search, setSearch] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [complementProduct, setComplementProduct] = useState<Product | null>(null);
    const [stockWarning, setStockWarning] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);
    const [closedHoursModal, setClosedHoursModal] = useState(false);
    const [clientError, setClientError] = useState<{ message: string } | null>(null);
    const [pointPayment, setPointPayment] = useState<{
        open: boolean;
        transactionId: number | null;
        orderCode: string | null;
        amount: number;
    }>({ open: false, transactionId: null, orderCode: null, amount: 0 });

    const selectedCustomer = useMemo(
        () => customers.find((c) => String(c.id) === customerId) ?? null,
        [customers, customerId]
    );

    const savedAddresses = selectedCustomer?.addresses ?? [];

    // Aplica taxa fixa automaticamente quando o bairro bate com a configuração
    useEffect(() => {
        try {
            const nb = deliveryNeighborhood.trim().toLowerCase();
            if (!nb) return;
            const match = deliveryConfig.neighborhood_fees?.find(
                (n) => (n.neighborhood ?? '').trim().toLowerCase() === nb
            );
            if (match) {
                setDeliveryFee(Number(match.fee).toFixed(2));
                setFeeSource(`Taxa fixa do bairro (${match.neighborhood})`);
                setOutOfRange(false);
            }
        } catch (err) {
            console.error('[DeliveryCreate] Erro ao aplicar taxa de bairro:', err);
            setClientError({ message: 'Erro ao calcular taxa de entrega para este cliente.' });
        }
    }, [deliveryNeighborhood, deliveryConfig.neighborhood_fees]);

    const calculateFeeByAddress = async () => {
        if (!deliveryAddress.trim() || calculatingFee) return;
        if (deliveryConfig.latitude === null || deliveryConfig.longitude === null) {
            setFeeSource('Configure a localização da loja em Área de Entrega primeiro.');
            return;
        }
        setCalculatingFee(true);
        setOutOfRange(false);
        try {
            const query = `${deliveryAddress}${deliveryNeighborhood ? ', ' + deliveryNeighborhood : ''}`;
            const lon = Number(deliveryConfig.longitude);
            const lat = Number(deliveryConfig.latitude);
            const viewbox = `${lon - 0.5},${lat + 0.5},${lon + 0.5},${lat - 0.5}`;
            const baseUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&accept-language=pt-BR&q=${encodeURIComponent(
                query
            )}`;

            let res = await fetch(`${baseUrl}&viewbox=${viewbox}`);
            let data = await res.json();

            if (!Array.isArray(data) || data.length === 0) {
                res = await fetch(baseUrl);
                data = await res.json();
            }

            if (Array.isArray(data) && data.length > 0) {
                const km = haversineKm(
                    lat,
                    lon,
                    parseFloat(data[0].lat),
                    parseFloat(data[0].lon)
                );
                setDistanceKm(km);
                if (km > deliveryConfig.max_radius_km) {
                    setOutOfRange(true);
                    setFeeSource(
                        `Fora da área máxima (${km.toFixed(1)} km > ${deliveryConfig.max_radius_km} km)`
                    );
                } else {
                    const nb = deliveryNeighborhood.trim().toLowerCase();
                    const match = deliveryConfig.neighborhood_fees?.find(
                        (n) => (n.neighborhood ?? '').trim().toLowerCase() === nb
                    );
                    if (match) {
                        setDeliveryFee(Number(match.fee).toFixed(2));
                        setFeeSource(`${km.toFixed(1)} km — Taxa fixa do bairro`);
                    } else {
                        const computed = Math.max(0, km * deliveryConfig.price_per_km);
                        setDeliveryFee(computed.toFixed(2));
                        setFeeSource(`${km.toFixed(1)} km × ${formatBRL(deliveryConfig.price_per_km)}/km`);
                    }
                }
            } else {
                setFeeSource('Endereço não encontrado no mapa. Tente incluir a cidade/estado.');
            }
        } catch {
            setFeeSource('Erro ao consultar o mapa. Tente novamente.');
        } finally {
            setCalculatingFee(false);
        }
    };

    const handleCustomerChange = (newId: string) => {
        try {
            setCustomerId(newId);
            setOutOfRange(false);
            setClientError(null);
            const cust = customers.find((c) => String(c.id) === newId);
            if (!cust) {
                setCustomerAddressId('');
                return;
            }
            const primaryAddr = cust.addresses?.find((a) => a.is_primary) ?? cust.addresses?.[0];
            if (primaryAddr) {
                setCustomerAddressId(String(primaryAddr.id));
                setDeliveryAddress(formatCustomerAddress(primaryAddr));
                setDeliveryNeighborhood(primaryAddr.neighborhood ?? '');
            } else {
                setCustomerAddressId('');
                setDeliveryAddress(cust.address ?? '');
                setDeliveryNeighborhood(cust.neighborhood ?? '');
            }
        } catch (err) {
            console.error('[DeliveryCreate] Erro ao selecionar cliente:', err);
            setClientError({ message: 'Erro ao selecionar este cliente. Tente outro ou digite o endereço manualmente.' });
        }
    };

    const handleAddressSelect = (addrId: string) => {
        try {
            setCustomerAddressId(addrId);
            setOutOfRange(false);
            setClientError(null);
            if (!addrId) return;
            const addr = savedAddresses.find((a) => String(a.id) === addrId);
            if (addr) {
                setDeliveryAddress(formatCustomerAddress(addr));
                setDeliveryNeighborhood(addr.neighborhood ?? '');
            }
        } catch (err) {
            console.error('[DeliveryCreate] Erro ao selecionar endereço:', err);
            setClientError({ message: 'Erro ao selecionar este endereço.' });
        }
    };

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return products;
        return products.filter((p) => p.name.toLowerCase().includes(q));
    }, [products, search]);

    const getProductQtyInCart = useCallback(
        (productId: number) =>
            cart
                .filter((item) => item.product.id === productId)
                .reduce((sum, item) => sum + item.quantity, 0),
        [cart]
    );

    const canAddProductQty = useCallback(
        (product: Product, extraQty: number) => {
            if (!product.track_stock) return true;
            const currentTotal = getProductQtyInCart(product.id);
            return product.stock_quantity > 0 && currentTotal + extraQty <= product.stock_quantity;
        },
        [getProductQtyInCart]
    );

    const pushCartItem = (
        product: Product,
        quantity: number,
        unitPrice: number,
        complements: SelectedComplementResult[]
    ) => {
        if (!canAddProductQty(product, quantity)) {
            setStockWarning(
                product.stock_quantity <= 0
                    ? `O produto "${product.name}" está com estoque zerado.`
                    : `Estoque insuficiente para "${product.name}" (disponível: ${product.stock_quantity}).`
            );
            return;
        }

        const key = buildLineKey(product.id, complements);
        setCart((prev) => {
            const existing = prev.find((i) => i.lineKey === key);
            if (existing) {
                return prev.map((i) =>
                    i.lineKey === key ? { ...i, quantity: i.quantity + quantity } : i
                );
            }
            return [
                ...prev,
                {
                    lineKey: key,
                    product,
                    quantity,
                    unit_price: unitPrice,
                    complements,
                },
            ];
        });
    };

    const addToCart = (product: Product) => {
        if (storeClosed) {
            setClosedHoursModal(true);
            return;
        }
        setStockWarning(null);
        if (product.complement_groups && product.complement_groups.length > 0) {
            if (product.track_stock && product.stock_quantity <= 0) {
                setStockWarning(`O produto "${product.name}" está com estoque zerado.`);
                return;
            }
            setComplementProduct(product);
            return;
        }
        pushCartItem(product, 1, product.price, []);
    };

    const updateLineQty = (lineKey: string, delta: number) => {
        setStockWarning(null);
        const item = cart.find((i) => i.lineKey === lineKey);
        if (!item) return;

        if (delta > 0 && !canAddProductQty(item.product, delta)) {
            setStockWarning(
                `Estoque insuficiente para "${item.product.name}" (disponível: ${item.product.stock_quantity}).`
            );
            return;
        }

        setCart((prev) =>
            prev
                .map((i) => (i.lineKey === lineKey ? { ...i, quantity: i.quantity + delta } : i))
                .filter((i) => i.quantity > 0)
        );
    };

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
        [cart]
    );
    const totalUnits = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity, 0),
        [cart]
    );

    useEffect(() => {
        if (subtotal <= 0 && appliedCoupon) {
            setAppliedCoupon(null);
        }
    }, [subtotal, appliedCoupon]);

    const feeNum = Math.max(0, parseFloat(deliveryFee || '0') || 0);
    const discountNum = appliedCoupon
        ? Math.min(subtotal, appliedCoupon.discount)
        : Math.min(subtotal, Math.max(0, parseFloat(discount || '0') || 0));
    const total = Math.max(0, subtotal - discountNum + feeNum);
    const paidNum = parseFloat(amountPaid || '0') || 0;
    const change = paymentMethod === 'dinheiro' && paidNum > total ? paidNum - total : 0;

    const quickCashValues = useMemo(() => {
        const base = Math.ceil(total);
        const candidates = [total, base, base + 10, base + 20, base + 50].filter(
            (v, idx, arr) =>
                v >= total && v > 0 && arr.findIndex((x) => Math.abs(x - v) < 0.001) === idx
        );
        return candidates.slice(0, 4);
    }, [total]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (storeClosed) {
            setClosedHoursModal(true);
            return;
        }
        if (cart.length === 0 || processing || outOfRange) return;

        if (pointPayment.transactionId) {
            setPointPayment((current) => ({ ...current, open: true }));
            return;
        }

        setProcessing(true);
        if (pointPaymentEnabled) {
            try {
                const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
                const response = await fetch('/delivery/orders/point-payment', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': token || '' },
                    body: JSON.stringify({
                        customer_id: customerId ? Number(customerId) : null,
                        customer_address_id: customerAddressId ? Number(customerAddressId) : null,
                        delivery_fee: feeNum,
                        coupon_code: appliedCoupon?.code || null,
                        discount: discountNum,
                        delivery_address: deliveryAddress || null,
                        delivery_neighborhood: deliveryNeighborhood || null,
                        notes: notes || null,
                        items: cart.map((item) => ({
                            product_id: item.product.id,
                            quantity: item.quantity,
                            complements: item.complements.map((complement) => ({ id: complement.id })),
                        })),
                    }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.message || 'Não foi possível enviar o pedido à maquininha.');
                setPointPayment({ open: true, transactionId: result.transaction_id, orderCode: result.order_code, amount: Number(result.amount) });
            } catch (paymentError) {
                setClientError({ message: paymentError instanceof Error ? paymentError.message : 'Não foi possível iniciar o pagamento na maquininha.' });
            } finally {
                setProcessing(false);
            }
            return;
        }

        router.post(
            '/delivery/orders',
            {
                customer_id: customerId ? Number(customerId) : null,
                customer_address_id: customerAddressId ? Number(customerAddressId) : null,
                payment_method: paymentMethod,
                delivery_fee: feeNum,
                coupon_code: appliedCoupon?.code || null,
                discount: discountNum,
                amount_paid: paymentMethod === 'dinheiro' && paidNum > 0 ? paidNum : total,
                delivery_address: deliveryAddress || null,
                delivery_neighborhood: deliveryNeighborhood || null,
                notes: notes || null,
                items: cart.map((i) => ({
                    product_id: i.product.id,
                    quantity: i.quantity,
                    complements: i.complements,
                })),
            },
            {
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <AppLayout title="Novo Pedido Delivery">
            <Head title="Novo Pedido Delivery - CoelhoPDV" />

            <ErrorBoundary>
                <form
                    onSubmit={handleSubmit}
                    className="w-full max-w-none space-y-4 xl:flex xl:h-[calc(100dvh-7rem)] xl:flex-col xl:overflow-hidden"
            >
                {storeClosed && (
                    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 mb-4">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
                            <div>
                                <h3 className="font-bold text-rose-900 text-sm">Loja Fora do Horário de Funcionamento</h3>
                                <p className="text-sm text-rose-700 mt-0.5">
                                    Criação de pedidos delivery está temporariamente bloqueada porque a loja está fora do horário de atendimento configurado. Configure os horários em Minha Loja ou aguarde o horário de abertura.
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
                {/* Avisos de Estoque, Raio ou Validação */}
                {(stockWarning || outOfRange || Object.keys(errors).length > 0) && (
                    <div
                        role="alert"
                        className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3"
                    >
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-900 space-y-1 font-medium">
                            {stockWarning && <p>{stockWarning}</p>}
                            {outOfRange && (
                                <p>
                                    Endereço fora da área máxima de entrega ({distanceKm?.toFixed(1)} km
                                    &gt; {deliveryConfig.max_radius_km} km).
                                </p>
                            )}
                            {Object.values(errors).map((err, idx) => (
                                <p key={idx}>{err}</p>
                            ))}
                        </div>
                    </div>
                )}
                {clientError && (
                    <div
                        role="alert"
                        className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 mb-4"
                    >
                        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                        <div className="text-sm text-rose-900 space-y-1 font-medium">
                            <p>{clientError.message}</p>
                            <button
                                onClick={() => setClientError(null)}
                                className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold text-rose-700 border border-rose-200 hover:bg-rose-100 transition cursor-pointer"
                            >
                                <X className="w-3 h-3" /> Dispensar
                            </button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 xl:min-h-0 xl:flex-1 xl:grid-cols-12 gap-5 xl:items-stretch">
                    {/* Painel do pedido e fechamento */}
                    <div className="order-2 xl:order-2 xl:col-span-5 2xl:col-span-4 xl:h-full xl:min-h-0 xl:overflow-hidden xl:flex xl:flex-col bg-white rounded-2xl shadow-xl shadow-slate-900/8 border border-slate-200 p-4 sm:p-5 space-y-3">
                        <div className="space-y-3 xl:shrink-0">
                        {/* Cliente e Endereço */}
                        <div className="grid grid-cols-1 gap-2.5 xl:shrink-0">
                            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <User className="w-4 h-4" style={{ color: primary }} />
                                <span>Cliente e Endereço</span>
                            </h2>

                            <div className="w-full min-w-0">
                                <label
                                    htmlFor="delivery-customer"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Cliente (opcional)
                                </label>
                                <select
                                    id="delivery-customer"
                                    value={customerId}
                                    onChange={(e) => handleCustomerChange(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-violet-600"
                                >
                                    <option value="">Cliente avulso / não cadastrado</option>
                                    {customers.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name} {c.phone ? `• ${c.phone}` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {savedAddresses.length > 0 && (
                                <div className="w-full min-w-0">
                                    <label
                                        htmlFor="delivery-saved-address"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Endereços salvos do cliente
                                    </label>
                                    <select
                                        id="delivery-saved-address"
                                        value={customerAddressId}
                                        onChange={(e) => handleAddressSelect(e.target.value)}
                                        className="w-full px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:border-violet-600"
                                    >
                                        <option value="">Digitar outro endereço</option>
                                        {savedAddresses.map((addr) => (
                                            <option key={addr.id} value={addr.id}>
                                                {addr.label ? `${addr.label}: ` : ''}
                                                {formatCustomerAddress(addr)}
                                                {addr.neighborhood ? ` — ${addr.neighborhood}` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="w-full min-w-0">
                                <label
                                    htmlFor="delivery-address"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Endereço de entrega *
                                </label>
                                <div className="flex gap-2 w-full">
                                    <div className="relative flex-1 min-w-0">
                                        <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        <input
                                            id="delivery-address"
                                            type="text"
                                            required={!customerAddressId}
                                            value={deliveryAddress}
                                            onChange={(e) => {
                                                setDeliveryAddress(e.target.value);
                                                if (customerAddressId) setCustomerAddressId('');
                                            }}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    calculateFeeByAddress();
                                                }
                                            }}
                                            placeholder="Rua, número, complemento..."
                                            className="w-full pl-10 pr-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-violet-600"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={calculateFeeByAddress}
                                        disabled={calculatingFee || !deliveryAddress.trim()}
                                        title="Calcular distância e taxa pelo endereço"
                                        className="px-4 py-2 rounded-full bg-violet-700 hover:bg-violet-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
                                    >
                                        <Navigation className="w-3.5 h-3.5" />
                                        <span>{calculatingFee ? '...' : 'Calcular'}</span>
                                    </button>
                                </div>
                                {feeSource && (
                                    <p
                                        className={`text-xs mt-1.5 font-medium ${
                                            outOfRange ? 'text-rose-600 font-semibold' : 'text-emerald-600'
                                        }`}
                                    >
                                        {feeSource}
                                    </p>
                                )}
                            </div>

                            <div className="w-full min-w-0">
                                <label
                                    htmlFor="delivery-neighborhood"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Bairro
                                </label>
                                <input
                                    id="delivery-neighborhood"
                                    type="text"
                                    value={deliveryNeighborhood}
                                    onChange={(e) => setDeliveryNeighborhood(e.target.value)}
                                    placeholder="Ex: Centro"
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-violet-600"
                                />
                            </div>

                            <div className="w-full min-w-0">
                                <label
                                    htmlFor="delivery-notes"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Observações do pedido
                                </label>
                                <textarea
                                    id="delivery-notes"
                                    rows={2}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Ex: Sem cebola, portão azul, tocar campainha..."
                                    className="w-full px-3 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-violet-600 resize-none"
                                />
                            </div>
                        </div>

                        </div>

                        {/* Itens e fechamento do pedido */}
                        <div className="flex min-h-0 flex-col space-y-2 pt-3 border-t border-slate-100 xl:flex-1">
                            <div className="flex items-center justify-between">
                                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
                                    <ShoppingBag className="w-4 h-4" style={{ color: primary }} />
                                    Itens do Pedido
                                </h2>
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600 tabular-nums">
                                    {totalUnits}
                                </span>
                            </div>

                            {cart.length === 0 ? (
                                <div className="flex min-h-24 flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-3 text-center text-xs text-slate-400">
                                    <ShoppingBag className="mx-auto mb-1 h-6 w-6 text-slate-300" />
                                    Selecione produtos para montar o pedido.
                                </div>
                            ) : (
                                <div className="min-h-24 flex-1 space-y-1.5 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/60 p-2 pr-1">
                                    {cart.map((item) => (
                                        <div
                                            key={item.lineKey}
                                            className="flex items-center gap-2 rounded-xl border border-slate-100 bg-white p-2.5"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-bold text-slate-800">
                                                    {item.product.name}
                                                </p>
                                                <p className="text-xs text-slate-500 tabular-nums">
                                                    {formatBRL(item.unit_price)} cada
                                                </p>
                                                {item.complements.map((complement) => (
                                                    <p key={complement.id} className="mt-1 truncate text-[11px] text-slate-500">
                                                        + {complement.name}
                                                        {complement.price > 0 ? ` (${formatBRL(complement.price)})` : ''}
                                                    </p>
                                                ))}
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => updateLineQty(item.lineKey, -1)}
                                                    aria-label="Diminuir quantidade"
                                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                                >
                                                    <Minus className="h-3.5 w-3.5" />
                                                </button>
                                                <span className="w-6 text-center text-sm font-bold tabular-nums">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => updateLineQty(item.lineKey, 1)}
                                                    aria-label="Aumentar quantidade"
                                                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => updateLineQty(item.lineKey, -item.quantity)}
                                                    aria-label="Remover item"
                                                    className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="shrink-0 space-y-1.5 rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-3 text-sm tabular-nums">
                                <div className="flex justify-between text-slate-500">
                                    <span>Subtotal</span>
                                    <span>{formatBRL(subtotal)}</span>
                                </div>
                                <div className="flex justify-between text-slate-500">
                                    <span>Taxa de entrega</span>
                                    <span>{formatBRL(feeNum)}</span>
                                </div>
                                {discountNum > 0 && (
                                    <div className="flex justify-between font-semibold text-emerald-600">
                                        <span>Desconto</span>
                                        <span>- {formatBRL(discountNum)}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between border-t border-slate-200 pt-2">
                                    <span className="font-bold text-slate-700">Total</span>
                                    <span className="text-2xl font-extrabold text-slate-900" style={{ color: primary }}>
                                        {formatBRL(total)}
                                    </span>
                                </div>
                            </div>

                            <div className="flex shrink-0 gap-2">
                                <button
                                    type="submit"
                                    disabled={storeClosed || processing || cart.length === 0 || outOfRange}
                                    style={{ backgroundColor: primary }}
                                    className="action-confirm min-h-12 flex-1 rounded-2xl px-3 py-3 text-sm font-extrabold shadow-lg disabled:pointer-events-none cursor-pointer"
                                >
                                    <CheckCircle2 className="h-5 w-5" />
                                    <span>{processing ? 'Enviando...' : pointPayment.transactionId ? 'Ver pagamento' : pointPaymentEnabled ? 'Enviar para a maquininha' : 'Criar Pedido Delivery'}</span>
                                </button>
                                <Link
                                    href="/delivery"
                                    className="action-cancel shrink-0 rounded-xl px-3 py-3 text-sm"
                                >
                                    <X className="h-4 w-4" />
                                    Cancelar
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* Catálogo de produtos */}
                    <div className="order-1 xl:order-1 xl:col-span-7 2xl:col-span-8 xl:h-full xl:min-h-0 xl:flex xl:flex-col xl:gap-3 min-w-0">
                        {/* Seletor de Produtos */}
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4 shadow-xs xl:flex xl:min-h-0 xl:flex-1 xl:flex-col">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                                    <Package className="w-4 h-4" style={{ color: primary }} />
                                    <span>Produtos ({filteredProducts.length})</span>
                                </h2>
                                <div className="relative w-full sm:w-64">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Buscar produto..."
                                        className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50/70 focus:bg-white border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                                    />
                                    {search && (
                                        <button
                                            type="button"
                                            onClick={() => setSearch('')}
                                            aria-label="Limpar busca"
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 content-start items-stretch gap-2.5 overflow-y-auto pr-1 xl:min-h-0 xl:flex-1">
                                {filteredProducts.map((product) => {
                                    const outOfStock = product.track_stock && product.stock_quantity <= 0;
                                    const inCartQty = getProductQtyInCart(product.id);
                                    const hasComplements =
                                        !!product.complement_groups && product.complement_groups.length > 0;

                                    return (
                                        <button
                                            key={product.id}
                                            type="button"
                                            onClick={() => addToCart(product)}
                                            className={`group h-[212px] w-full text-left rounded-xl border overflow-hidden transition-all cursor-pointer flex flex-col ${
                                                outOfStock
                                                    ? 'bg-slate-50 border-slate-200 opacity-60'
                                                    : inCartQty > 0
                                                    ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/15'
                                                    : 'bg-white border-slate-200 hover:border-emerald-500 hover:shadow-xs'
                                            }`}
                                        >
                                            <div className="relative h-24 w-full shrink-0 bg-slate-100 flex items-center justify-center overflow-hidden">
                                                {product.image_url ? (
                                                    <img
                                                        src={product.image_url}
                                                        alt={product.name}
                                                        className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-200"
                                                    />
                                                ) : (
                                                    <Package className="w-8 h-8 text-slate-300" />
                                                )}
                                                {inCartQty > 0 && (
                                                    <span
                                                        style={{ backgroundColor: primary }}
                                                        className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[11px] font-extrabold text-white shadow-xs tabular-nums"
                                                    >
                                                        {inCartQty}x
                                                    </span>
                                                )}
                                            </div>
                                            <div className="p-3 w-full flex-1 min-h-0 flex flex-col justify-between gap-2">
                                                <div>
                                                    <span className="text-sm font-bold text-slate-800 line-clamp-2 leading-snug block">
                                                        {product.name}
                                                    </span>
                                                    {hasComplements && (
                                                        <span className="text-[10px] font-semibold text-slate-400 mt-0.5 block">
                                                            Com complementos
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center justify-between text-xs gap-1">
                                                    <span className="font-extrabold text-emerald-600 tabular-nums">
                                                        {formatBRL(product.price)}
                                                    </span>
                                                    {product.track_stock && (
                                                        <span
                                                            className={`tabular-nums ${
                                                                outOfStock
                                                                    ? 'text-rose-600 font-semibold'
                                                                    : 'text-slate-400'
                                                            }`}
                                                        >
                                                            {outOfStock ? 'Zerado' : `${product.stock_quantity} un`}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Pagamento e Taxas em cartão independente */}
                        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-2.5 xl:shrink-0">
                            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                <Wallet className="w-4 h-4" style={{ color: primary }} />
                                <span>Pagamento e Taxas</span>
                            </h2>

                            {pointPaymentEnabled ? (
                                <p className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs font-semibold text-sky-900">
                                    O pagamento será concluído na maquininha associada ao Delivery.
                                </p>
                            ) : (
                                <div className="grid grid-cols-4 gap-1.5">
                                    {[
                                        { id: 'pix', label: 'PIX', icon: QrCode },
                                        { id: 'credito', label: 'Crédito', icon: CreditCard },
                                        { id: 'debito', label: 'Débito', icon: CreditCard },
                                        { id: 'dinheiro', label: 'Dinheiro', icon: DollarSign },
                                    ].map((pm) => {
                                        const Icon = pm.icon;
                                        const active = paymentMethod === pm.id;

                                        return (
                                            <button
                                                key={pm.id}
                                                type="button"
                                                onClick={() => setPaymentMethod(pm.id as typeof paymentMethod)}
                                                className={`flex min-h-10 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${active ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)] text-white' : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'}`}
                                            >
                                                <Icon className="h-4 w-4" />
                                                <span>{pm.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="delivery-fee" className="mb-1 block text-xs font-semibold text-slate-700">
                                        Taxa de entrega (R$)
                                    </label>
                                    <input
                                        id="delivery-fee"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={deliveryFee}
                                        onChange={(event) => {
                                            setDeliveryFee(event.target.value);
                                            setFeeSource('Taxa informada manualmente');
                                        }}
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="delivery-discount" className="mb-1 block text-xs font-semibold text-slate-700">
                                        Desconto (R$)
                                    </label>
                                    <input
                                        id="delivery-discount"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={discount}
                                        onChange={(event) => setDiscount(event.target.value)}
                                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none tabular-nums"
                                    />
                                </div>
                            </div>

                            <div className="mb-3">
                                <span className="mb-1 block text-xs font-semibold text-slate-700">
                                    Cupom de Desconto
                                </span>
                                <CouponInput
                                    subtotal={subtotal}
                                    channel="delivery"
                                    customerId={customerId ? Number(customerId) : null}
                                    appliedCoupon={appliedCoupon}
                                    availableCoupons={availableCoupons}
                                    onApply={setAppliedCoupon}
                                />
                            </div>

                            {!pointPaymentEnabled && paymentMethod === 'dinheiro' && (
                                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                                    <div>
                                        <label htmlFor="delivery-amount-paid" className="mb-1 block text-xs font-semibold text-slate-700">
                                            Troco para (R$)
                                        </label>
                                        <input
                                            id="delivery-amount-paid"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={amountPaid}
                                            onChange={(event) => setAmountPaid(event.target.value)}
                                            placeholder={total.toFixed(2)}
                                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none tabular-nums"
                                        />
                                    </div>
                                    <div className="flex flex-col justify-end">
                                        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                                            <span className="text-xs text-slate-500">Troco:</span>
                                            <span className="font-extrabold text-emerald-600 tabular-nums">
                                                {formatBRL(change)}
                                            </span>
                                        </div>
                                    </div>
                                    {total > 0 && quickCashValues.length > 0 && (
                                        <div className="col-span-2 flex flex-wrap gap-1.5">
                                            {quickCashValues.map((value, index) => (
                                                <button
                                                    key={index}
                                                    type="button"
                                                    onClick={() => setAmountPaid(value.toFixed(2))}
                                                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 tabular-nums"
                                                >
                                                    {index === 0 && Math.abs(value - total) < 0.001
                                                        ? 'Exato'
                                                        : formatBRL(value)}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                </div>
            </form>
                <PointPaymentModal
                    open={pointPayment.open}
                    transactionId={pointPayment.transactionId}
                    orderCode={pointPayment.orderCode}
                    amount={pointPayment.amount}
                    onClose={() => setPointPayment((current) => ({ ...current, open: false }))}
                    onCancelled={() => setPointPayment({ open: false, transactionId: null, orderCode: null, amount: 0 })}
                    onPaid={() => router.visit('/delivery')}
                />
            </ErrorBoundary>

            {complementProduct && (
                <ProductComplementsModal
                    product={complementProduct}
                    primaryColor={primary}
                    onClose={() => setComplementProduct(null)}
                    onConfirm={(selected, totalUnitPrice) => {
                        pushCartItem(complementProduct, 1, totalUnitPrice, selected);
                        setComplementProduct(null);
                    }}
                />
            )}
            {/* Modal: Loja fechada fora do horário (Delivery) */ }
            <Modal
                open={closedHoursModal}
                onClose={() => setClosedHoursModal(false)}
                title="Loja Fora do Horário de Funcionamento"
                maxWidth="md"
            >
                <div className="space-y-3 text-sm">
                    <p className="text-slate-700">
                        O pedido delivery está bloqueado porque a loja está fora do horário de funcionamento configurado. Não é possível criar pedidos no momento.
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