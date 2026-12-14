import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Search,
    ShoppingBag,
    Plus,
    Minus,
    Trash2,
    X,
    MapPin,
    Ticket,
    QrCode,
    Banknote,
    CreditCard,
    Copy,
    Check,
    CheckCircle2,
    Clock,
    AlertCircle,
    Loader2,
    Store as StoreIcon,
    Phone,
    UtensilsCrossed,
    ChevronLeft,
    ChevronRight,
    Info,
    PackageCheck,
    MessageSquare,
    Film,
    Play,
    Volume2,
    VolumeX,
    Maximize2,
} from 'lucide-react';
import { formatBRL } from '../../lib/format';
import { maskCEP, maskCPF, maskPhone } from '../../lib/masks';
import MercadoPagoCardPayment, { type MercadoPagoCardFormData } from '../../components/MercadoPagoCardPayment';

interface TimeInterval {
    start: string;
    end: string;
}

interface DayHours {
    open: boolean;
    intervals?: TimeInterval[];
    start?: string;
    end?: string;
}

interface ComplementItem {
    id: number;
    name: string;
    price: number;
    image_url?: string | null;
    images?: ProductGalleryImage[];
}

interface ProductGalleryImage {
    id: number | string | null;
    image_url: string;
    sort_order: number;
}

interface ComplementGroup {
    id: number;
    name: string;
    is_required: boolean;
    min_choices: number;
    max_choices: number;
    complements: ComplementItem[];
}

interface MenuProduct {
    id: number;
    category_id: number | null;
    category_name: string;
    name: string;
    description?: string | null;
    image_url?: string | null;
    images?: ProductGalleryImage[];
    video_url?: string | null;
    price: number;
    promotional_price?: number | null;
    stock_quantity: number;
    track_stock: boolean;
    badge_color?: string | null;
    complement_groups: ComplementGroup[];
}

const effectiveMenuPrice = (product: Pick<MenuProduct, 'price' | 'promotional_price'>) => {
    const promotionalPrice = Number(product.promotional_price ?? 0);
    return promotionalPrice > 0 && promotionalPrice < product.price ? promotionalPrice : product.price;
};

interface MenuCategory {
    id: number;
    name: string;
}

interface MenuBanner {
    id: number;
    title: string;
    image_url: string;
    action_type: 'none' | 'product' | 'url' | 'whatsapp' | 'phone' | 'category';
    target_product_id?: number | null;
    target_category_id?: number | null;
    target_url?: string | null;
    whatsapp_number?: string | null;
    phone_number?: string | null;
    action_label?: string | null;
    whatsapp_message?: string | null;
    display_device: 'all' | 'mobile' | 'desktop';
    design_config?: { width?: number; height?: number } | null;
}

interface StoreInfo {
    id: number;
    display_name: string;
    phone?: string | null;
    address?: string | null;
    logo_url?: string | null;
    digital_menu_slug: string;
    digital_menu_theme: 'modern' | 'dark' | 'classic' | 'minimal' | 'vibrant' | string;
    digital_menu_primary_color: string;
    digital_menu_secondary_color: string;
    digital_menu_background_color?: string | null;
    digital_menu_description?: string | null;
    digital_menu_banner_url?: string | null;
    enforce_opening_hours: boolean;
    opening_hours?: Record<string, DayHours> | null;
    digital_menu_cash_enabled: boolean;
    digital_menu_show_delivery_time: boolean;
    digital_menu_preparation_minutes: number;
    digital_menu_delivery_minutes_per_km: number;
}

interface CartItem {
    key: string;
    product: MenuProduct;
    quantity: number;
    complements: ComplementItem[];
    notes?: string;
    unitPrice: number;
}

interface PixOrderResponse {
    transaction_id?: number;
    order_id: number;
    order_code: string;
    amount: number;
    subtotal: number;
    discount: number;
    delivery_fee: number;
    total: number;
    status: string;
    qr_code_base64?: string | null;
    copy_paste?: string | null;
    payment_method?: 'pix' | 'debito' | 'credito' | 'dinheiro';
    message?: string;
}

interface PaymentMethodsConfig {
    pix: boolean;
    debit: boolean;
    credit: boolean;
    cash: boolean;
    auto_charge: boolean;
    credit_min_amount: number;
    credit_max_installments: number;
    credit_interest_percent: number;
    credit_min_amount?: number;
    mp_public_key?: string | null;
}

const DAYS_OF_WEEK = [
    { key: 'mon', label: 'Segunda-feira', short: 'Seg' },
    { key: 'tue', label: 'Terça-feira', short: 'Ter' },
    { key: 'wed', label: 'Quarta-feira', short: 'Qua' },
    { key: 'thu', label: 'Quinta-feira', short: 'Qui' },
    { key: 'fri', label: 'Sexta-feira', short: 'Sex' },
    { key: 'sat', label: 'Sábado', short: 'Sáb' },
    { key: 'sun', label: 'Domingo', short: 'Dom' },
] as const;

const THEME_STYLES: Record<
    string,
    {
        bg: string;
        surface: string;
        surfaceMuted: string;
        border: string;
        text: string;
        textMuted: string;
        isDark: boolean;
        cardRadius: string;
        shadow: string;
    }
> = {
    modern: {
        bg: '#f8fafc',
        surface: '#ffffff',
        surfaceMuted: '#f1f5f9',
        border: '#e2e8f0',
        text: '#0f172a',
        textMuted: '#64748b',
        isDark: false,
        cardRadius: 'rounded-2xl',
        shadow: 'shadow-sm',
    },
    dark: {
        bg: '#09090b',
        surface: '#18181b',
        surfaceMuted: '#27272a',
        border: '#27272a',
        text: '#fafafa',
        textMuted: '#a1a1aa',
        isDark: true,
        cardRadius: 'rounded-2xl',
        shadow: 'shadow-lg shadow-black/20',
    },
    classic: {
        bg: '#faf7f2',
        surface: '#ffffff',
        surfaceMuted: '#f5efe6',
        border: '#e7dfd3',
        text: '#292524',
        textMuted: '#78716c',
        isDark: false,
        cardRadius: 'rounded-xl',
        shadow: 'shadow-sm',
    },
    minimal: {
        bg: '#ffffff',
        surface: '#ffffff',
        surfaceMuted: '#f8fafc',
        border: '#e5e7eb',
        text: '#111827',
        textMuted: '#6b7280',
        isDark: false,
        cardRadius: 'rounded-xl',
        shadow: '',
    },
    vibrant: {
        bg: '#fff7ed',
        surface: '#ffffff',
        surfaceMuted: '#ffedd5',
        border: '#fed7aa',
        text: '#1e293b',
        textMuted: '#64748b',
        isDark: false,
        cardRadius: 'rounded-3xl',
        shadow: 'shadow-sm',
    },
};

function getCsrfToken(): string {
    return (
        document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || ''
    );
}

function formatDayIntervals(day?: DayHours): string {
    if (!day || !day.open) return 'Fechado';
    const intervals =
        Array.isArray(day.intervals) && day.intervals.length > 0
            ? day.intervals
            : day.start || day.end
            ? [{ start: day.start || '08:00', end: day.end || '22:00' }]
            : [];
    if (intervals.length === 0) return 'Fechado';
    return intervals.map((i) => `${i.start} às ${i.end}`).join(' · ');
}

function formatEstimatedDeliveryTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (hours === 0) return `${minutes} min`;
    if (remainingMinutes === 0) return `${hours} h`;

    return `${hours} h ${remainingMinutes} min`;
}

function getTodayKey(): string {
    const map = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    return map[new Date().getDay()] || 'mon';
}

function getOrderedProductImages(product: MenuProduct): ProductGalleryImage[] {
    const images = [...(product.images || [])].sort((first, second) => first.sort_order - second.sort_order);

    if (product.image_url && !images.some((image) => image.image_url === product.image_url)) {
        images.push({
            id: `legacy-${product.id}`,
            image_url: product.image_url,
            sort_order: (images.at(-1)?.sort_order ?? -1) + 1,
        });
    }

    return images;
}

export default function DigitalMenuShow({
    store,
    categories,
    products,
    banners,
    isOpenNow,
    apiBase,
    paymentMethods,
}: {
    store: StoreInfo;
    categories: MenuCategory[];
    products: MenuProduct[];
    banners: MenuBanner[];
    isOpenNow: boolean;
    apiBase: string;
    paymentMethods: PaymentMethodsConfig;
}) {
    const theme = THEME_STYLES[store.digital_menu_theme] || THEME_STYLES.modern;
    const primary = store.digital_menu_primary_color || '#2563eb';
    const secondary = store.digital_menu_secondary_color || '#0f172a';
    const pageBg = store.digital_menu_background_color || theme.bg;
    const todayKey = getTodayKey();

    const [selectedCategory, setSelectedCategory] = useState<number | 'all'>('all');
    const [activeBannerIndex, setActiveBannerIndex] = useState(0);
    const [isMobileViewport, setIsMobileViewport] = useState(false);
    const [bannerManualPause, setBannerManualPause] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [cartOpen, setCartOpen] = useState(false);
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [hoursModalOpen, setHoursModalOpen] = useState(false);

    // Product detail modal
    const [activeProduct, setActiveProduct] = useState<MenuProduct | null>(null);
    const [activeMediaIndex, setActiveMediaIndex] = useState(0);
    const [videoFailed, setVideoFailed] = useState(false);
    const [videoReady, setVideoReady] = useState(false);
    const [videoUnmuted, setVideoUnmuted] = useState(false);
    const [videoRetry, setVideoRetry] = useState(0);
    const videoRef = useRef<HTMLVideoElement>(null);
    const [selectedComplements, setSelectedComplements] = useState<Record<number, number[]>>({});
    const [modalQty, setModalQty] = useState(1);
    const [modalNotes, setModalNotes] = useState('');
    const [modalError, setModalError] = useState<string | null>(null);

    // Coupon state
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponError, setCouponError] = useState<string | null>(null);

    // Customer & Address state (automatic masks)
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [whatsapp, setWhatsapp] = useState('');
    const [cpf, setCpf] = useState('');
    const [requireCpfHighlight, setRequireCpfHighlight] = useState(false);

    const [postalCode, setPostalCode] = useState('');
    const [street, setStreet] = useState('');
    const [number, setNumber] = useState('');
    const [complement, setComplement] = useState('');
    const [neighborhood, setNeighborhood] = useState('');
    const [city, setCity] = useState('');
    const [stateUf, setStateUf] = useState('');
    const [reference, setReference] = useState('');
    const [orderNotes, setOrderNotes] = useState('');

    // Freight state
    const [cepLoading, setCepLoading] = useState(false);
    const [freightLoading, setFreightLoading] = useState(false);
    const [freightFee, setFreightFee] = useState<number>(0);
    const [freightLabel, setFreightLabel] = useState<string | null>(null);
    const [freightOutOfRange, setFreightOutOfRange] = useState(false);
    const [freightCalculated, setFreightCalculated] = useState(false);
    const [estimatedDeliveryMinutes, setEstimatedDeliveryMinutes] = useState<number | null>(null);

    // Checkout / PIX state
    const [submitting, setSubmitting] = useState(false);
    const [checkoutError, setCheckoutError] = useState<string | null>(null);
    const [pixOrder, setPixOrder] = useState<PixOrderResponse | null>(null);
    const [pixStatus, setPixStatus] = useState<string>('PENDING');
    const [copiedPix, setCopiedPix] = useState(false);
    const checkoutFormRef = useRef<HTMLFormElement>(null);
    const bannerResumeTimeoutRef = useRef<number | null>(null);
    const bannerTouchStartXRef = useRef<number | null>(null);

    const visibleBanners = useMemo(
        () => banners.filter((banner) => banner.display_device === 'all' || (isMobileViewport ? banner.display_device === 'mobile' : banner.display_device === 'desktop')),
        [banners, isMobileViewport]
    );
    const activeBanner = visibleBanners[activeBannerIndex] ?? null;

    useEffect(() => {
        const viewport = window.matchMedia('(max-width: 639px)');
        const updateViewport = () => setIsMobileViewport(viewport.matches);
        updateViewport();
        viewport.addEventListener('change', updateViewport);
        return () => viewport.removeEventListener('change', updateViewport);
    }, []);

    useEffect(() => {
        if (visibleBanners.length < 2 || bannerManualPause) return;
        const interval = window.setInterval(() => {
            setActiveBannerIndex((current) => (current + 1) % visibleBanners.length);
        }, 2000);
        return () => window.clearInterval(interval);
    }, [visibleBanners.length, bannerManualPause]);

    useEffect(() => () => {
        if (bannerResumeTimeoutRef.current !== null) {
            window.clearTimeout(bannerResumeTimeoutRef.current);
        }
    }, []);

    const navigateBannerManually = (index: number) => {
        if (visibleBanners.length < 2) return;

        setActiveBannerIndex((index + visibleBanners.length) % visibleBanners.length);
        setBannerManualPause(true);

        if (bannerResumeTimeoutRef.current !== null) {
            window.clearTimeout(bannerResumeTimeoutRef.current);
        }

        bannerResumeTimeoutRef.current = window.setTimeout(() => {
            setBannerManualPause(false);
            bannerResumeTimeoutRef.current = null;
        }, 5000);
    };

    const handleBannerTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
        bannerTouchStartXRef.current = event.touches[0]?.clientX ?? null;
    };

    const handleBannerTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
        const startX = bannerTouchStartXRef.current;
        const endX = event.changedTouches[0]?.clientX;
        bannerTouchStartXRef.current = null;

        if (startX === null || endX === undefined || Math.abs(endX - startX) < 40) return;

        navigateBannerManually(activeBannerIndex + (endX < startX ? 1 : -1));
    };

    // Payment method state
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'pix' | 'debito' | 'credito' | 'dinheiro'>(() => {
        if (paymentMethods.pix) return 'pix';
        if (paymentMethods.debit) return 'debito';
        if (paymentMethods.credit) return 'credito';
        return 'dinheiro';
    });

    // Card payment state
    const [cardInstallments, setCardInstallments] = useState(1);

    const filteredProducts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return products.filter((p) => {
            if (selectedCategory !== 'all' && p.category_id !== selectedCategory) return false;
            if (q && !p.name.toLowerCase().includes(q) && !(p.description || '').toLowerCase().includes(q)) {
                return false;
            }
            return true;
        });
    }, [products, selectedCategory, searchQuery]);

    const groupedProducts = useMemo(() => {
        if (selectedCategory !== 'all' || searchQuery.trim() !== '') {
            return [{ id: 'filtered', title: selectedCategory === 'all' ? 'Resultados da busca' : (categories.find((c) => c.id === selectedCategory)?.name || 'Produtos'), items: filteredProducts }];
        }
        const groups: { id: string | number; title: string; items: MenuProduct[] }[] = [];
        for (const cat of categories) {
            const items = filteredProducts.filter((p) => p.category_id === cat.id);
            if (items.length > 0) {
                groups.push({ id: cat.id, title: cat.name, items });
            }
        }
        const uncategorized = filteredProducts.filter((p) => !p.category_id);
        if (uncategorized.length > 0) {
            groups.push({ id: 'other', title: 'Outros', items: uncategorized });
        }
        return groups;
    }, [filteredProducts, categories, selectedCategory, searchQuery]);

    const subtotal = useMemo(
        () => cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
        [cart]
    );
    const totalItems = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
    const discount = appliedCoupon ? Math.min(appliedCoupon.discount, subtotal) : 0;
    const total = Math.max(0, subtotal - discount + (freightCalculated ? freightFee : 0));
    const cardInterest = selectedPaymentMethod === 'credito' && paymentMethods.auto_charge
        ? total * paymentMethods.credit_interest_percent * Math.max(0, cardInstallments - 1) / 100
        : 0;
    const paymentTotal = Math.round((total + cardInterest) * 100) / 100;

    const openPaymentModal = () => {
        if (!checkoutFormRef.current?.reportValidity()) return;

        setCheckoutError(null);
        setPaymentModalOpen(true);
    };

    const hasOpeningHours = Boolean(
        store.opening_hours && Object.keys(store.opening_hours).length > 0
    );
    const todayHoursText = hasOpeningHours
        ? formatDayIntervals(store.opening_hours?.[todayKey])
        : null;

    // Poll PIX status
    useEffect(() => {
        if (!pixOrder?.transaction_id || pixStatus !== 'PENDING') return;

        const interval = setInterval(async () => {
            try {
                const res = await fetch(`${apiBase}/pix/${pixOrder.transaction_id}/status`, {
                    headers: { Accept: 'application/json' },
                });
                if (res.ok) {
                    const data = await res.json();
                    if (data.status === 'PAID') {
                        setPixStatus('PAID');
                        setCart([]);
                        setAppliedCoupon(null);
                    } else if (data.status !== 'PENDING') {
                        setPixStatus(data.status);
                    }
                }
            } catch {
                // ignore transient network errors
            }
        }, 3000);

        return () => clearInterval(interval);
    }, [pixOrder, pixStatus, apiBase]);

    const openProductModal = (product: MenuProduct) => {
        setActiveProduct(product);
        setActiveMediaIndex(product.video_url ? -1 : 0);
        setVideoFailed(false);
        setVideoReady(false);
        setVideoUnmuted(false);
        setVideoRetry(0);
        setSelectedComplements({});
        setModalQty(1);
        setModalNotes('');
        setModalError(null);
    };

    const openBannerDestination = (banner: MenuBanner) => {
        if (banner.action_type === 'product') {
            const product = products.find((item) => item.id === banner.target_product_id);
            if (product) openProductModal(product);
            return;
        }

        if (banner.action_type === 'category' && banner.target_category_id) {
            setSelectedCategory(banner.target_category_id);
            document.getElementById('menu-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
        }

        if (banner.action_type === 'url' && banner.target_url) {
            window.open(banner.target_url, '_blank', 'noopener,noreferrer');
            return;
        }

        if (banner.action_type === 'whatsapp' && banner.whatsapp_number) {
            const number = banner.whatsapp_number.replace(/\D/g, '');
            const message = banner.whatsapp_message ? `?text=${encodeURIComponent(banner.whatsapp_message)}` : '';
            window.open(`https://wa.me/${number}${message}`, '_blank', 'noopener,noreferrer');
            return;
        }

        if (banner.action_type === 'phone' && banner.phone_number) {
            window.location.href = `tel:${banner.phone_number.replace(/[^\d+]/g, '')}`;
        }
    };

    const toggleComplement = (group: ComplementGroup, itemId: number) => {
        setModalError(null);
        setSelectedComplements((prev) => {
            const current = prev[group.id] || [];
            if (current.includes(itemId)) {
                return { ...prev, [group.id]: current.filter((id) => id !== itemId) };
            }
            if (group.max_choices === 1) {
                return { ...prev, [group.id]: [itemId] };
            }
            if (group.max_choices > 0 && current.length >= group.max_choices) {
                return prev;
            }
            return { ...prev, [group.id]: [...current, itemId] };
        });
    };

    const modalMissingRequired = useMemo(() => {
        if (!activeProduct) return [];
        const missing: string[] = [];
        for (const group of activeProduct.complement_groups) {
            const chosen = (selectedComplements[group.id] || []).length;
            const minRequired = group.is_required ? Math.max(1, group.min_choices) : group.min_choices;
            if (chosen < minRequired) {
                missing.push(`${group.name} (mín. ${minRequired})`);
            }
        }
        return missing;
    }, [activeProduct, selectedComplements]);

    const modalUnitTotal = useMemo(() => {
        if (!activeProduct) return 0;
        let extra = 0;
        for (const group of activeProduct.complement_groups) {
            const ids = selectedComplements[group.id] || [];
            for (const c of group.complements) {
                if (ids.includes(c.id)) extra += c.price;
            }
        }
        return effectiveMenuPrice(activeProduct) + extra;
    }, [activeProduct, selectedComplements]);

    const confirmProductModal = () => {
        if (!activeProduct) return;
        if (activeProduct.track_stock && activeProduct.stock_quantity <= 0) {
            setModalError('Este produto está esgotado no momento.');
            return;
        }
        if (modalMissingRequired.length > 0) {
            setModalError(`Selecione as opções obrigatórias: ${modalMissingRequired.join(', ')}.`);
            return;
        }
        const chosenItems: ComplementItem[] = [];
        for (const group of activeProduct.complement_groups) {
            const ids = selectedComplements[group.id] || [];
            for (const c of group.complements) {
                if (ids.includes(c.id)) chosenItems.push(c);
            }
        }
        addToCart(activeProduct, chosenItems, modalQty, modalNotes.trim() || undefined);
        setActiveProduct(null);
    };

    const addToCart = (
        product: MenuProduct,
        complements: ComplementItem[],
        quantity: number,
        notes?: string
    ) => {
        const compKey = complements.map((c) => c.id).sort().join(',');
        const key = `${product.id}:${compKey}:${notes || ''}`;
        const extra = complements.reduce((s, c) => s + c.price, 0);
        const unitPrice = effectiveMenuPrice(product) + extra;

        setCart((prev) => {
            const existing = prev.find((i) => i.key === key);
            if (existing) {
                const maxQty = product.track_stock ? product.stock_quantity : 999;
                return prev.map((i) =>
                    i.key === key ? { ...i, quantity: Math.min(maxQty, i.quantity + quantity) } : i
                );
            }
            return [...prev, { key, product, quantity, complements, notes, unitPrice }];
        });
    };

    const updateCartQty = (key: string, delta: number) => {
        setCart((prev) =>
            prev
                .map((i) => {
                    if (i.key !== key) return i;
                    const maxQty = i.product.track_stock ? i.product.stock_quantity : 999;
                    return { ...i, quantity: Math.min(maxQty, i.quantity + delta) };
                })
                .filter((i) => i.quantity > 0)
        );
    };

    const invalidateFreight = () => {
        setFreightCalculated(false);
        setFreightOutOfRange(false);
        setFreightLabel(null);
        setEstimatedDeliveryMinutes(null);
    };

    const calculateFreight = async (overrideAddr?: {
        postal_code?: string;
        street?: string;
        number?: string;
        neighborhood?: string;
        city?: string;
        state?: string;
    }) => {
        const nb = overrideAddr?.neighborhood ?? neighborhood;
        const ct = overrideAddr?.city ?? city;
        const st = overrideAddr?.state ?? stateUf;
        if (!nb.trim() || !ct.trim() || !st.trim()) {
            setFreightCalculated(false);
            setEstimatedDeliveryMinutes(null);
            setFreightLabel('Preencha bairro, cidade e UF para calcular o frete.');
            return;
        }
        setFreightCalculated(false);
        setFreightOutOfRange(false);
        setEstimatedDeliveryMinutes(null);
        setFreightLoading(true);
        try {
            const res = await fetch(`${apiBase}/frete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    postal_code: overrideAddr?.postal_code ?? postalCode,
                    street: overrideAddr?.street ?? street,
                    number: overrideAddr?.number ?? number,
                    neighborhood: nb,
                    city: ct,
                    state: st,
                }),
            });
            const data = await res.json();
            if (res.ok) {
                setFreightFee(Number(data.fee || 0));
                setFreightLabel(data.source_label || 'Frete calculado');
                setFreightOutOfRange(Boolean(data.out_of_range));
                setFreightCalculated(true);
                setEstimatedDeliveryMinutes(
                    data.estimated_delivery_minutes === null || data.estimated_delivery_minutes === undefined
                        ? null
                        : Number(data.estimated_delivery_minutes)
                );
            } else {
                setFreightCalculated(false);
                setEstimatedDeliveryMinutes(null);
                setFreightLabel(data.message || 'Não foi possível calcular o frete.');
            }
        } catch {
            setFreightCalculated(false);
            setEstimatedDeliveryMinutes(null);
            setFreightLabel('Erro de conexão ao calcular frete.');
        } finally {
            setFreightLoading(false);
        }
    };

    const handleCepChange = async (rawValue: string) => {
        const masked = maskCEP(rawValue);
        invalidateFreight();
        setPostalCode(masked);
        const digits = masked.replace(/\D/g, '');
        if (digits.length === 8) {
            setCepLoading(true);
            try {
                const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
                const data = await res.json();
                if (!data.erro) {
                    const newStreet = data.logradouro || street;
                    const newNb = data.bairro || neighborhood;
                    const newCity = data.localidade || city;
                    const newUf = data.uf || stateUf;
                    setStreet(newStreet);
                    setNeighborhood(newNb);
                    setCity(newCity);
                    setStateUf(newUf);
                    if (newNb && newCity && newUf) {
                        await calculateFreight({
                            postal_code: masked,
                            street: newStreet,
                            number,
                            neighborhood: newNb,
                            city: newCity,
                            state: newUf,
                        });
                    }
                }
            } catch {
                // ignore ViaCEP error
            } finally {
                setCepLoading(false);
            }
        }
    };

    const applyCoupon = async () => {
        if (!couponCode.trim()) return;
        setCouponLoading(true);
        setCouponError(null);
        try {
            const res = await fetch(`${apiBase}/cupom`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    code: couponCode,
                    subtotal,
                    whatsapp,
                }),
            });
            const data = await res.json();
            if (res.ok && data.valid) {
                setAppliedCoupon({ code: data.code, discount: Number(data.discount) });
            } else {
                const firstErr =
                    data.errors?.coupon_code?.[0] || data.message || 'Cupom inválido.';
                setCouponError(firstErr);
                setAppliedCoupon(null);
            }
        } catch {
            setCouponError('Erro ao validar cupom.');
        } finally {
            setCouponLoading(false);
        }
    };

    const buildOrderPayload = () => {
        const itemNotes = cart
            .filter((item) => item.notes)
            .map((item) => `${item.quantity}x ${item.product.name}: ${item.notes}`)
            .join(' | ');
        const combinedNotes = [orderNotes.trim(), itemNotes].filter(Boolean).join('\n');

        return {
            first_name: firstName,
            last_name: lastName,
            whatsapp,
            cpf: cpf || null,
            postal_code: postalCode,
            street,
            number,
            complement: complement || null,
            neighborhood,
            city,
            state: stateUf.toUpperCase(),
            reference: reference || null,
            coupon_code: appliedCoupon?.code || null,
            payment_method: selectedPaymentMethod,
            notes: combinedNotes || null,
            items: cart.map((item) => ({
                product_id: item.product.id,
                quantity: item.quantity,
                complements: item.complements.map((complementItem) => ({ id: complementItem.id })),
            })),
        };
    };

    const submitDeliveryOrder = async () => {
        setCheckoutError(null);

        if (cart.length === 0) {
            setCheckoutError('Seu carrinho está vazio.');
            return;
        }
        if (freightOutOfRange) {
            setCheckoutError('Seu endereço está fora da área máxima de entrega desta loja.');
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch(`${apiBase}/pedidos/pix`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify(buildOrderPayload()),
            });

            const data = await res.json();
            if (!res.ok) {
                if (data.requires_customer_cpf) {
                    setRequireCpfHighlight(true);
                }
                const firstValidation = data.errors
                    ? (Object.values(data.errors).flat()[0] as string)
                    : null;
                setCheckoutError(firstValidation || data.error || data.message || 'Erro ao gerar pedido.');
                return;
            }

            setPixOrder(data);
            setPixStatus(data.status || 'PENDING');
            setPaymentModalOpen(false);
            if (data.status === 'AWAITING_DELIVERY_PAYMENT') {
                setCart([]);
                setAppliedCoupon(null);
            }
        } catch {
            setCheckoutError('Erro de conexão ao enviar pedido. Tente novamente.');
        } finally {
            setSubmitting(false);
        }
    };

    const submitCardPayment = async (cardData: MercadoPagoCardFormData) => {
        setCheckoutError(null);
        if (cart.length === 0 || freightOutOfRange) {
            throw new Error('Confira os itens e o endereço de entrega antes de pagar.');
        }

        setSubmitting(true);
        try {
            const response = await fetch(`${apiBase}/pedidos/cartao`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({ ...buildOrderPayload(), ...cardData }),
            });
            const data = await response.json();

            if (!response.ok) {
                if (data.requires_customer_cpf) setRequireCpfHighlight(true);
                const firstValidation = data.errors ? (Object.values(data.errors).flat()[0] as string) : null;
                const message = firstValidation || data.error || data.message || 'Não foi possível processar o cartão.';
                setCheckoutError(message);
                throw new Error(message);
            }

            setPixOrder(data);
            setPixStatus(data.status || 'PENDING');
            setPaymentModalOpen(false);
            if (data.status === 'PAID') {
                setCart([]);
                setAppliedCoupon(null);
            }
        } catch (error) {
            if (error instanceof Error && !error.message.includes('Failed to fetch')) {
                setCheckoutError(error.message);
            } else {
                setCheckoutError('Erro de conexão ao enviar o pagamento. Tente novamente.');
            }
            throw error;
        } finally {
            setSubmitting(false);
        }
    };

    const copyPixCode = () => {
        if (!pixOrder?.copy_paste) return;
        navigator.clipboard?.writeText(pixOrder.copy_paste);
        setCopiedPix(true);
        setTimeout(() => setCopiedPix(false), 2500);
    };

    const inputStyle: React.CSSProperties = {
        backgroundColor: theme.isDark ? '#27272a' : '#ffffff',
        borderColor: theme.border,
        color: theme.text,
    };
    const activeGalleryImages = activeProduct ? getOrderedProductImages(activeProduct) : [];

    return (
        <div
            className="min-h-screen pb-28 transition-colors antialiased"
            style={{ backgroundColor: pageBg, color: theme.text }}
        >
            <Head title={`${store.display_name} — Cardápio Digital`} />

            {/* Cover Banner */}
            <div
                className="relative h-48 w-full overflow-hidden sm:h-72"
                style={{
                    background: `radial-gradient(circle at 75% 15%, ${primary}bb 0%, transparent 42%), linear-gradient(135deg, ${secondary} 0%, ${primary} 100%)`,
                }}
            >
                {store.digital_menu_banner_url && (
                    <img
                        src={store.digital_menu_banner_url}
                        alt={store.display_name}
                        className="h-full w-full object-cover"
                    />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/10" />
            </div>

            {/* Store Info Card overlapping banner */}
            <div className="relative z-10 mx-auto -mt-10 max-w-5xl px-3 sm:-mt-14 sm:px-6">
                <div
                    className={`${theme.cardRadius} ${theme.shadow} overflow-visible border p-4 sm:p-6`}
                    style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                >
                    <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                        {/* Logo */}
                        <div
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 overflow-hidden flex items-center justify-center shrink-0 shadow-md -mt-10 sm:-mt-12"
                            style={{
                                backgroundColor: theme.surface,
                                borderColor: theme.surface,
                            }}
                        >
                            {store.logo_url ? (
                                <img
                                    src={store.logo_url}
                                    alt={store.display_name}
                                    className="h-full w-full object-contain p-1"
                                />
                            ) : (
                                <div
                                    className="w-full h-full flex items-center justify-center text-white"
                                    style={{ backgroundColor: primary }}
                                >
                                    <StoreIcon className="w-9 h-9" />
                                </div>
                            )}
                        </div>

                        {/* Name, status, address, hours */}
                        <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                                    {store.display_name}
                                </h1>

                                <div className="flex items-center gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                                            isOpenNow
                                                ? 'bg-emerald-500/15 text-emerald-600'
                                                : 'bg-rose-500/15 text-rose-600'
                                        }`}
                                    >
                                        <span
                                            className={`w-2 h-2 rounded-full ${
                                                isOpenNow ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                                            }`}
                                        />
                                        {isOpenNow ? 'Aberto agora' : 'Fechado'}
                                    </span>

                                    {hasOpeningHours && (
                                        <button
                                            type="button"
                                            onClick={() => setHoursModalOpen(true)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer hover:opacity-80"
                                            style={{ borderColor: theme.border, color: theme.textMuted }}
                                        >
                                            <Clock className="w-3.5 h-3.5" />
                                            Horários
                                        </button>
                                    )}
                                </div>
                            </div>

                            {store.digital_menu_description && (
                                <p className="text-xs sm:text-sm mt-1.5 leading-relaxed" style={{ color: theme.textMuted }}>
                                    {store.digital_menu_description}
                                </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 mt-3 text-xs" style={{ color: theme.textMuted }}>
                                {store.address && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: primary }} />
                                        <span>{store.address}</span>
                                    </span>
                                )}
                                {store.phone && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Phone className="w-3.5 h-3.5 shrink-0" style={{ color: primary }} />
                                        <span>{store.phone}</span>
                                    </span>
                                )}
                                {todayHoursText && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: primary }} />
                                        <span>Hoje: {todayHoursText}</span>
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Closed Store Banner with Opening Hours */}
            {!isOpenNow && (
                <div className="max-w-5xl mx-auto px-3 sm:px-6 mt-4">
                    <div className="flex flex-col gap-3 rounded-2xl border border-rose-300/70 bg-rose-50 p-4 text-rose-900 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-2.5">
                            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                            <div>
                                <h2 className="text-sm font-bold">Estamos fechados no momento</h2>
                                <p className="mt-0.5 text-xs text-rose-700">
                                    Você pode explorar o cardápio. Os pedidos voltam durante o horário de funcionamento.
                                </p>
                            </div>
                        </div>
                        {hasOpeningHours && (
                            <button
                                type="button"
                                onClick={() => setHoursModalOpen(true)}
                                className="shrink-0 self-start rounded-xl border border-rose-300 bg-white/70 px-3 py-2 text-xs font-bold text-rose-800 transition-colors hover:bg-white sm:self-auto"
                            >
                                Ver horários
                            </button>
                        )}
                    </div>
                </div>
            )}

            {activeBanner && (
                <section aria-label="Campanhas e promoções" className="mx-auto mt-4 max-w-5xl px-3 sm:px-6">
                    <div
                        className="relative w-full overflow-hidden rounded-none shadow-sm sm:rounded-2xl"
                        onTouchStart={handleBannerTouchStart}
                        onTouchEnd={handleBannerTouchEnd}
                        style={{
                            aspectRatio: activeBanner.design_config?.width && activeBanner.design_config.height
                                ? `${activeBanner.design_config.width} / ${activeBanner.design_config.height}`
                                : '3 / 1',
                            backgroundColor: theme.surfaceMuted,
                        }}
                    >
                        <AnimatePresence mode="wait">
                            <motion.img
                                key={activeBanner.id}
                                src={activeBanner.image_url}
                                alt={activeBanner.title}
                                initial={{ opacity: 0, x: 24 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -24 }}
                                transition={{ duration: 0.3, ease: 'easeOut' }}
                                className="absolute inset-0 h-full w-full object-contain"
                            />
                        </AnimatePresence>
                        {activeBanner.action_type !== 'none' && (
                            <button
                                type="button"
                                onClick={() => openBannerDestination(activeBanner)}
                                aria-label={activeBanner.action_label || `Abrir ${activeBanner.title}`}
                                className="absolute inset-0 z-10 h-full w-full cursor-pointer"
                            />
                        )}
                        {visibleBanners.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => navigateBannerManually(activeBannerIndex - 1)}
                                    aria-label="Banner anterior"
                                    className="absolute left-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70"
                                >
                                    <ChevronLeft className="h-5 w-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigateBannerManually(activeBannerIndex + 1)}
                                    aria-label="Próximo banner"
                                    className="absolute right-3 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70"
                                >
                                    <ChevronRight className="h-5 w-5" />
                                </button>
                                <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-1.5">
                                    {visibleBanners.map((banner, index) => (
                                        <button
                                            key={banner.id}
                                            type="button"
                                            onClick={() => navigateBannerManually(index)}
                                            aria-label={`Exibir banner ${index + 1}`}
                                            className={`h-2 rounded-full transition-all ${index === activeBannerIndex ? 'w-6 bg-white' : 'w-2 bg-white/60'}`}
                                        />
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </section>
            )}

            {/* Sticky Search & Category Tabs */}
            <div
                className="sticky top-0 z-20 mt-4 border-y backdrop-blur-md"
                style={{
                    backgroundColor: theme.isDark ? 'rgba(24,24,27,0.92)' : 'rgba(255,255,255,0.92)',
                    borderColor: theme.border,
                }}
            >
                <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 space-y-2.5">
                    <div className="relative">
                        <Search
                            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
                            style={{ color: theme.textMuted }}
                        />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="O que você procura hoje?"
                            className="w-full pl-10 pr-9 py-2.5 rounded-xl border text-sm outline-none"
                            style={inputStyle}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-black/5 cursor-pointer"
                            >
                                <X className="w-3.5 h-3.5" style={{ color: theme.textMuted }} />
                            </button>
                        )}
                    </div>

                    {categories.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                            <button
                                type="button"
                                onClick={() => setSelectedCategory('all')}
                                className="px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer"
                                style={
                                    selectedCategory === 'all'
                                        ? { backgroundColor: primary, color: '#ffffff' }
                                        : { backgroundColor: theme.surfaceMuted, color: theme.textMuted }
                                }
                            >
                                Todos ({products.length})
                            </button>
                            {categories.map((cat) => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat.id)}
                                    className="px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer"
                                    style={
                                        selectedCategory === cat.id
                                            ? { backgroundColor: primary, color: '#ffffff' }
                                            : { backgroundColor: theme.surfaceMuted, color: theme.textMuted }
                                    }
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Menu Sections */}
            <main id="menu-products" className="mx-auto w-full max-w-[1440px] px-3 py-5 sm:px-6 sm:py-6 lg:px-8">
                {groupedProducts.length === 0 || filteredProducts.length === 0 ? (
                    <div
                        className={`${theme.cardRadius} border p-10 text-center`}
                        style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                    >
                        <UtensilsCrossed className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm font-semibold">Nenhum produto encontrado</p>
                        <p className="text-xs mt-1" style={{ color: theme.textMuted }}>
                            Tente buscar por outro nome ou limpar os filtros.
                        </p>
                    </div>
                ) : (
                    groupedProducts.map((group) => (
                        <motion.section key={group.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.38 }} className="mb-7 space-y-3 last:mb-0 sm:mb-9 sm:space-y-4">
                                    <div className="flex items-end justify-between border-b pb-3" style={{ borderColor: theme.border }}>
                                        <div>
                                            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]" style={{ color: primary }}>Feito para você</p>
                                            <h2 className="mt-1 text-xl sm:text-2xl font-black tracking-tight">
                                    {group.title}
                                            </h2>
                                        </div>
                                        <span className="rounded-full px-3 py-1 text-[11px] font-bold" style={{ color: theme.textMuted, backgroundColor: theme.surfaceMuted }}>
                                    {group.items.length} {group.items.length === 1 ? 'item' : 'itens'}
                                </span>
                            </div>

                                    <motion.div layout className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-4">
                                        {group.items.map((product, productIndex) => {
                                    const outOfStock = product.track_stock && product.stock_quantity <= 0;
                                    const lowStock =
                                        product.track_stock &&
                                        product.stock_quantity > 0 &&
                                        product.stock_quantity <= 5;
                                    const hasComplements = product.complement_groups.length > 0;
                                    const cardImageUrl = getOrderedProductImages(product)[0]?.image_url || product.image_url;

                                    return (
                                        <motion.button
                                            key={product.id}
                                            type="button"
                                            onClick={() => openProductModal(product)}
                                            initial={{ opacity: 0, y: 14 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: Math.min(productIndex * 0.045, 0.28), duration: 0.3 }}
                                            whileHover={{ y: -4 }}
                                            whileTap={{ scale: 0.985 }}
                                            className={`w-full text-left ${theme.cardRadius} ${theme.shadow} border overflow-hidden flex flex-col transition-shadow cursor-pointer hover:shadow-xl ${
                                                outOfStock ? 'opacity-65' : ''
                                            }`}
                                            style={{
                                                backgroundColor: theme.surface,
                                                borderColor: theme.border,
                                            }}
                                        >
                                            <div className="relative h-32 overflow-hidden sm:h-40 lg:h-44" style={{ backgroundColor: theme.surfaceMuted }}>
                                                {cardImageUrl ? (
                                                    <img
                                                        src={cardImageUrl}
                                                        alt={product.name}
                                                        loading="lazy"
                                                        className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center"><UtensilsCrossed className="h-10 w-10 opacity-20" /></div>
                                                )}
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10" />
                                                <div className="absolute left-2 top-2 flex max-w-[calc(100%-1rem)] gap-1.5 sm:left-3 sm:top-3 sm:gap-2">
                                                    <span className="truncate rounded-full px-2 py-1 text-[9px] font-extrabold uppercase tracking-wide text-white backdrop-blur sm:px-2.5 sm:text-[10px]" style={{ backgroundColor: `${primary}e8` }}>{product.category_name}</span>
                                                    {product.video_url && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[9px] font-bold text-white backdrop-blur sm:px-2.5 sm:text-[10px]"><Play className="h-3 w-3 fill-current" /> Vídeo</span>}
                                                </div>
                                                {(outOfStock || lowStock) && (
                                                    <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${outOfStock ? 'bg-rose-500 text-white' : 'bg-amber-300 text-amber-950'}`}>{outOfStock ? 'Esgotado' : `Restam ${product.stock_quantity}`}</span>
                                                )}
                                                {product.video_url && <span className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-white/90 text-slate-900 shadow-xl backdrop-blur"><Play className="ml-0.5 h-4 w-4" /></span>}
                                            </div>

                                            <div className="flex min-h-32 flex-1 flex-col justify-between p-2.5 sm:min-h-36 sm:p-3 lg:p-4">
                                                <div>
                                                    <div className="flex items-start justify-between gap-2">
                                                        <h3 className="line-clamp-2 text-sm font-extrabold leading-snug sm:text-base">
                                                            {product.name}
                                                        </h3>
                                                    </div>
                                                    {product.description && (
                                                        <p
                                                            className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed sm:mt-2 sm:text-xs"
                                                            style={{ color: theme.textMuted }}
                                                        >
                                                            {product.description}
                                                        </p>
                                                    )}
                                                    <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:mt-3">
                                                        {hasComplements && (
                                                            <span
                                                                className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                                                style={{
                                                                    backgroundColor: `${primary}14`,
                                                                    color: primary,
                                                                }}
                                                            >
                                                                Personalizável
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="mt-3 flex items-end justify-between gap-1.5 border-t pt-2 sm:mt-4 sm:pt-3" style={{ borderColor: theme.border }}>
                                                    <div>
                                                        <span className="block text-[8px] font-semibold uppercase tracking-wider sm:text-[10px]" style={{ color: theme.textMuted }}>A partir de</span>
                                                        {effectiveMenuPrice(product) < product.price ? (
                                                            <span className="flex flex-wrap items-baseline gap-1.5">
                                                                <span className="text-[10px] font-semibold text-slate-400 line-through sm:text-xs">{formatBRL(product.price)}</span>
                                                                <span className="whitespace-nowrap text-base font-black text-rose-600 sm:text-xl">{formatBRL(effectiveMenuPrice(product))}</span>
                                                            </span>
                                                        ) : (
                                                            <span className="whitespace-nowrap text-base font-black sm:text-xl" style={{ color: primary }}>
                                                                {formatBRL(product.price)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span
                                                        className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1.5 text-[9px] font-extrabold text-white shadow-sm sm:gap-1.5 sm:px-3 sm:py-2 sm:text-[11px]"
                                                        style={{ backgroundColor: primary }}
                                                    >
                                                        <span className="hidden min-[360px]:inline">Escolher</span>
                                                        <ChevronRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                                    </span>
                                                </div>
                                            </div>
                                        </motion.button>
                                    );
                                })}
                            </motion.div>
                        </motion.section>
                    ))
                )}
            </main>

            {/* Floating Bottom Cart Bar */}
            {totalItems > 0 && (
                <div className="fixed bottom-4 inset-x-3 sm:inset-x-6 z-30 max-w-xl mx-auto">
                    <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className="w-full py-3.5 px-5 rounded-2xl text-white font-bold shadow-2xl flex items-center justify-between cursor-pointer transition-transform active:scale-[0.99]"
                        style={{ backgroundColor: primary }}
                    >
                        <div className="flex items-center gap-3">
                            <span className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center text-xs font-extrabold">
                                {totalItems}
                            </span>
                            <span className="text-sm">Ver Sacola</span>
                        </div>
                        <span className="text-base font-extrabold">{formatBRL(subtotal)}</span>
                    </button>
                </div>
            )}

            {/* Opening Hours Modal */}
            {hoursModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
                    <div
                        className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border overflow-hidden"
                        style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                    >
                        <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: theme.border }}>
                            <div className="flex items-center gap-2">
                                <Clock className="w-5 h-5" style={{ color: primary }} />
                                <h3 className="font-bold text-base">Horários de Funcionamento</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setHoursModalOpen(false)}
                                className="p-2 rounded-xl hover:bg-black/5 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-4 space-y-2">
                            {DAYS_OF_WEEK.map((d) => {
                                const text = formatDayIntervals(store.opening_hours?.[d.key]);
                                const isToday = d.key === todayKey;
                                return (
                                    <div
                                        key={d.key}
                                        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm"
                                        style={{
                                            backgroundColor: isToday ? `${primary}14` : theme.surfaceMuted,
                                        }}
                                    >
                                        <span className={isToday ? 'font-bold' : 'font-medium'}>
                                            {d.label} {isToday && '(Hoje)'}
                                        </span>
                                        <span
                                            className={`text-xs font-semibold ${
                                                text === 'Fechado' ? 'text-rose-500' : ''
                                            }`}
                                            style={text !== 'Fechado' ? { color: primary } : undefined}
                                        >
                                            {text}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Complete Product Detail & Complements Modal */}
            {activeProduct && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex justify-center bg-black/80 backdrop-blur-md"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) setActiveProduct(null);
                    }}
                >
                    <div
                        className="relative grid h-[100dvh] w-full grid-cols-1 grid-rows-[42dvh_minmax(0,1fr)] overflow-hidden border shadow-2xl lg:grid-rows-1 lg:grid-cols-[1.05fr_.95fr]"
                        style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                    >
                        <div className="flex min-h-0 flex-col gap-3 bg-gradient-to-br from-black/[0.025] to-transparent p-3 sm:p-5">
                            <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl sm:rounded-3xl" style={{ backgroundColor: theme.surfaceMuted }}>
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.div
                                        key={`${activeProduct.id}-${activeMediaIndex}-${videoRetry}`}
                                        initial={{ opacity: 0, scale: 1.02 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.985 }}
                                        transition={{ duration: 0.24 }}
                                        className="absolute inset-0 flex items-center justify-center"
                                    >
                                        {activeMediaIndex === -1 && activeProduct.video_url && !videoFailed ? (
                                            <>
                                                <video
                                                    key={`${activeProduct.id}-video-${videoRetry}`}
                                                    ref={videoRef}
                                                    src={activeProduct.video_url}
                                                    poster={activeGalleryImages[0]?.image_url}
                                                    controls
                                                    autoPlay
                                                    muted={!videoUnmuted}
                                                    loop
                                                    playsInline
                                                    preload="auto"
                                                    onLoadedData={() => setVideoReady(true)}
                                                    onCanPlay={() => setVideoReady(true)}
                                                    onError={() => {
                                                        setVideoFailed(true);
                                                        setVideoReady(false);
                                                    }}
                                                    className="h-full w-full bg-black object-contain"
                                                />
                                                {!videoReady && (
                                                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/30 text-white">
                                                        <Loader2 className="h-9 w-9 animate-spin" />
                                                        <span className="text-xs font-bold">Carregando apresentação…</span>
                                                    </div>
                                                )}
                                                <div className="absolute right-3 top-3 flex gap-2">
                                                    <button type="button" onClick={() => setVideoUnmuted((current) => !current)} aria-label={videoUnmuted ? 'Desativar áudio' : 'Ativar áudio'} className="rounded-full border border-white/20 bg-black/55 p-2.5 text-white shadow-lg backdrop-blur transition hover:bg-black/75">
                                                        {videoUnmuted ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                                                    </button>
                                                    <button type="button" onClick={() => videoRef.current?.requestFullscreen?.()} aria-label="Expandir vídeo" className="rounded-full border border-white/20 bg-black/55 p-2.5 text-white shadow-lg backdrop-blur transition hover:bg-black/75">
                                                        <Maximize2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </>
                                        ) : activeMediaIndex === -1 && videoFailed ? (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950 p-6 text-center text-white">
                                                {activeGalleryImages[0]?.image_url && <img src={activeGalleryImages[0].image_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 blur-sm" />}
                                                <div className="relative z-10 flex flex-col items-center gap-3">
                                                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15"><Play className="ml-1 h-6 w-6 fill-current" /></span>
                                                    <p className="max-w-xs text-sm font-bold">Este vídeo não conseguiu ser reproduzido neste navegador.</p>
                                                    <button type="button" onClick={() => {
                                                        setVideoFailed(false);
                                                        setVideoReady(false);
                                                        setVideoRetry((retry) => retry + 1);
                                                    }} className="rounded-full px-4 py-2 text-xs font-extrabold text-white shadow-lg" style={{ backgroundColor: primary }}>Tentar reproduzir novamente</button>
                                                </div>
                                            </div>
                                        ) : activeGalleryImages[Math.max(activeMediaIndex, 0)]?.image_url ? (
                                            <img
                                                src={activeGalleryImages[Math.max(activeMediaIndex, 0)].image_url}
                                                alt={`${activeProduct.name} — foto ${Math.max(activeMediaIndex, 0) + 1}`}
                                                className="h-full w-full object-contain"
                                            />
                                        ) : (
                                            <UtensilsCrossed className="h-14 w-14 opacity-20" />
                                        )}
                                    </motion.div>
                                </AnimatePresence>

                                <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2">
                                    <span className="rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-lg backdrop-blur" style={{ backgroundColor: `${primary}e8` }}>{activeProduct.category_name}</span>
                                    <span className="rounded-full border border-white/20 bg-black/45 px-3 py-1.5 text-[10px] font-bold text-white backdrop-blur">{activeMediaIndex === -1 ? 'Apresentação em vídeo' : activeGalleryImages.length > 0 ? `Foto ${activeMediaIndex + 1} de ${activeGalleryImages.length}` : 'Produto'}</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveProduct(null)}
                                    aria-label="Fechar produto"
                                    className="absolute left-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white shadow-lg backdrop-blur transition hover:scale-105 hover:bg-black/75 lg:hidden"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>

                            {(activeProduct.video_url || activeGalleryImages.length > 1) && (
                                <div className="flex gap-2 overflow-x-auto py-1 no-scrollbar" aria-label="Galeria do produto">
                                    {activeProduct.video_url && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActiveMediaIndex(-1);
                                                setVideoFailed(false);
                                                setVideoReady(false);
                                                setVideoUnmuted(false);
                                            }}
                                            aria-label="Reproduzir vídeo do produto"
                                            aria-pressed={activeMediaIndex === -1}
                                            className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition sm:h-[4.5rem] sm:w-28 ${activeMediaIndex === -1 ? 'scale-[1.02] shadow-lg' : 'opacity-65 hover:opacity-100'}`}
                                            style={{ borderColor: activeMediaIndex === -1 ? primary : theme.border }}
                                        >
                                            {activeGalleryImages[0]?.image_url ? <img src={activeGalleryImages[0].image_url} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center" style={{ backgroundColor: theme.surfaceMuted }}><Film className="h-5 w-5" /></span>}
                                            <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white"><Play className="h-4 w-4 fill-current" /></span>
                                            <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[8px] font-extrabold uppercase text-white">Vídeo</span>
                                        </button>
                                    )}
                                    {activeGalleryImages.map((image, index) => (
                                        <button
                                            key={image.id ?? `photo-${index}`}
                                            type="button"
                                            onClick={() => setActiveMediaIndex(index)}
                                            aria-label={`Ver foto ${index + 1} de ${activeGalleryImages.length}`}
                                            aria-pressed={activeMediaIndex === index}
                                            className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition sm:h-[4.5rem] sm:w-28 ${activeMediaIndex === index ? 'scale-[1.02] shadow-lg' : 'opacity-65 hover:opacity-100'}`}
                                            style={{ borderColor: activeMediaIndex === index ? primary : theme.border }}
                                        >
                                            <img src={image.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
                                            <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 py-0.5 text-[8px] font-extrabold text-white">{index + 1}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Scrollable Details & Complements */}
                        <div className="flex min-h-0 flex-col overflow-hidden border-t lg:border-l lg:border-t-0" style={{ borderColor: theme.border }}>
                        <button
                            type="button"
                            onClick={() => setActiveProduct(null)}
                            aria-label="Fechar produto"
                            className="absolute right-5 top-5 z-10 hidden h-10 w-10 items-center justify-center rounded-full border bg-black/55 text-white shadow-lg backdrop-blur transition hover:scale-105 hover:bg-black/75 lg:flex"
                            style={{ borderColor: 'rgba(255,255,255,.25)' }}
                        >
                            <X className="h-5 w-5" />
                        </button>
                        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:pt-16">
                        <div className="space-y-5">
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <h3 className="font-extrabold text-lg sm:text-xl leading-tight">
                                        {activeProduct.name}
                                    </h3>
                                    <span className="flex shrink-0 flex-col items-end">
                                        {effectiveMenuPrice(activeProduct) < activeProduct.price && <span className="text-xs font-semibold text-slate-400 line-through">{formatBRL(activeProduct.price)}</span>}
                                        <span className="font-extrabold text-lg" style={{ color: primary }}>{formatBRL(effectiveMenuPrice(activeProduct))}</span>
                                    </span>
                                </div>

                                {/* Stock / Availability Badge */}
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                    {activeProduct.track_stock ? (
                                        activeProduct.stock_quantity > 0 ? (
                                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600">
                                                <PackageCheck className="w-3.5 h-3.5" />
                                                {activeProduct.stock_quantity} disponíveis
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600">
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                Produto esgotado
                                            </span>
                                        )
                                    ) : (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600">
                                            <PackageCheck className="w-3.5 h-3.5" />
                                            Disponível para entrega
                                        </span>
                                    )}
                                </div>

                                {activeProduct.description ? (
                                    <p className="text-xs sm:text-sm mt-3 leading-relaxed" style={{ color: theme.textMuted }}>
                                        {activeProduct.description}
                                    </p>
                                ) : (
                                    <p className="text-xs mt-3 italic" style={{ color: theme.textMuted }}>
                                        Preparado na hora com ingredientes selecionados.
                                    </p>
                                )}
                            </div>

                            {/* Complement Groups */}
                            {activeProduct.complement_groups.map((group) => {
                                const chosen = selectedComplements[group.id] || [];
                                const minRequired = group.is_required ? Math.max(1, group.min_choices) : group.min_choices;
                                const satisfied = chosen.length >= minRequired;
                                return (
                                    <div
                                        key={group.id}
                                        className="rounded-2xl border p-3.5 space-y-2.5"
                                        style={{
                                            borderColor: group.is_required && !satisfied ? '#f59e0b80' : theme.border,
                                            backgroundColor: theme.surfaceMuted,
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <div className="text-sm font-bold">{group.name}</div>
                                                <div className="text-[11px]" style={{ color: theme.textMuted }}>
                                                    {group.max_choices === 1
                                                        ? 'Escolha 1 opção'
                                                        : minRequired > 0
                                                        ? `Escolha de ${minRequired} até ${group.max_choices} opções`
                                                        : `Escolha até ${group.max_choices} opções`}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="text-[11px] font-semibold" style={{ color: theme.textMuted }}>
                                                    {chosen.length}/{group.max_choices}
                                                </span>
                                                <span
                                                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                                        group.is_required
                                                            ? satisfied
                                                                ? 'bg-emerald-500/15 text-emerald-600'
                                                                : 'bg-amber-500/20 text-amber-700'
                                                            : 'bg-slate-500/15 text-slate-500'
                                                    }`}
                                                >
                                                    {group.is_required ? (satisfied ? 'Ok' : 'Obrigatório') : 'Opcional'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5">
                                            {group.complements.map((c) => {
                                                const checked = chosen.includes(c.id);
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => toggleComplement(group, c.id)}
                                                        className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border text-left text-sm cursor-pointer transition-all"
                                                        style={{
                                                            borderColor: checked ? primary : theme.border,
                                                            backgroundColor: checked ? `${primary}14` : theme.surface,
                                                        }}
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            {c.image_url && (
                                                                <img
                                                                    src={c.image_url}
                                                                    alt={c.name}
                                                                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                                                                />
                                                            )}
                                                            <span className="font-medium truncate">{c.name}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2.5 shrink-0">
                                                            <span className="text-xs font-bold" style={{ color: primary }}>
                                                                {c.price > 0 ? `+ ${formatBRL(c.price)}` : 'Grátis'}
                                                            </span>
                                                            <span
                                                                className={`w-5 h-5 flex items-center justify-center border ${
                                                                    group.max_choices === 1 ? 'rounded-full' : 'rounded-md'
                                                                }`}
                                                                style={{
                                                                    borderColor: checked ? primary : theme.border,
                                                                    backgroundColor: checked ? primary : 'transparent',
                                                                }}
                                                            >
                                                                {checked && <Check className="w-3 h-3 text-white" />}
                                                            </span>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Item Notes */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold flex items-center gap-1.5" style={{ color: theme.textMuted }}>
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    Alguma observação?
                                </label>
                                <textarea
                                    rows={2}
                                    value={modalNotes}
                                    onChange={(e) => setModalNotes(e.target.value)}
                                    placeholder="Ex: Sem cebola, maionese à parte..."
                                    className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                                    style={inputStyle}
                                />
                            </div>

                            {modalError && (
                                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 font-semibold flex items-center gap-2">
                                    <Info className="w-4 h-4 shrink-0" />
                                    <span>{modalError}</span>
                                </div>
                            )}
                        </div>
                        </div>

                        {/* Sticky Footer */}
                        <div
                            className="p-4 border-t flex items-center justify-between gap-3 shrink-0"
                            style={{ borderColor: theme.border, backgroundColor: theme.surface }}
                        >
                            <div
                                className="flex items-center gap-1 border rounded-xl px-1.5 py-1"
                                style={{ borderColor: theme.border }}
                            >
                                <button
                                    type="button"
                                    onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                                    className="p-2 cursor-pointer"
                                >
                                    <Minus className="w-4 h-4" />
                                </button>
                                <span className="text-sm font-extrabold w-6 text-center">{modalQty}</span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setModalQty((q) => {
                                            const max = activeProduct.track_stock
                                                ? Math.max(1, activeProduct.stock_quantity)
                                                : 999;
                                            return Math.min(max, q + 1);
                                        })
                                    }
                                    className="p-2 cursor-pointer"
                                >
                                    <Plus className="w-4 h-4" />
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={confirmProductModal}
                                disabled={
                                    (activeProduct.track_stock && activeProduct.stock_quantity <= 0) ||
                                    !isOpenNow
                                }
                                className="flex-1 py-3.5 px-4 rounded-xl text-white font-bold text-sm flex items-center justify-between cursor-pointer disabled:opacity-50"
                                style={{ backgroundColor: primary }}
                            >
                                <span>
                                    {activeProduct.track_stock && activeProduct.stock_quantity <= 0
                                        ? 'Esgotado'
                                        : !isOpenNow
                                        ? 'Loja fechada'
                                        : modalMissingRequired.length > 0
                                        ? 'Escolha os obrigatórios'
                                        : 'Adicionar'}
                                </span>
                                <span>{formatBRL(modalUnitTotal * modalQty)}</span>
                            </button>
                        </div>
                    </div>
                    </div>
                </motion.div>
            )}

            {/* Cart & Checkout Drawer */}
            {cartOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
                    <div
                        className="w-full sm:max-w-lg h-full flex flex-col border-l overflow-hidden"
                        style={{ backgroundColor: theme.surface, borderColor: theme.border }}
                    >
                        <div
                            className="p-4 border-b flex items-center justify-between shrink-0"
                            style={{ borderColor: theme.border }}
                        >
                            <div className="flex items-center gap-2">
                                <ShoppingBag className="w-5 h-5" style={{ color: primary }} />
                                <h2 className="font-bold text-base">
                                    {pixOrder ? `Pedido ${pixOrder.order_code}` : 'Sua Sacola e Checkout'}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCartOpen(false)}
                                className="p-2 rounded-xl hover:bg-black/5 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-6">
                            {pixOrder ? (
                                <div className="space-y-5 text-center py-4">
                                    {pixStatus === 'PAID' ? (
                                        <div className="space-y-3 py-6">
                                            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
                                            <h3 className="text-xl font-extrabold">Pagamento Confirmado!</h3>
                                            <p className="text-sm" style={{ color: theme.textMuted }}>
                                                Seu pedido <strong>{pixOrder.order_code}</strong> já foi enviado para a cozinha.
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPixOrder(null);
                                                    setCartOpen(false);
                                                }}
                                                className="mt-4 px-6 py-3 rounded-xl text-white font-bold text-sm cursor-pointer"
                                                style={{ backgroundColor: primary }}
                                            >
                                                Voltar ao Cardápio
                                            </button>
                                        </div>
                                    ) : pixStatus === 'AWAITING_DELIVERY_PAYMENT' ? (
                                        <div className="space-y-3 py-6">
                                            <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-500" />
                                            <h3 className="text-xl font-extrabold">Pedido confirmado!</h3>
                                            <p className="text-sm" style={{ color: theme.textMuted }}>
                                                Pedido <strong>{pixOrder.order_code}</strong>. {pixOrder.message || 'O pagamento será feito na entrega.'}
                                            </p>
                                            <button type="button" onClick={() => { setPixOrder(null); setCartOpen(false); }} className="mt-4 rounded-xl px-6 py-3 text-sm font-bold text-white" style={{ backgroundColor: primary }}>Voltar ao Cardápio</button>
                                        </div>
                                    ) : pixStatus !== 'PENDING' ? (
                                        <div className="space-y-3 py-6">
                                            <AlertCircle className="mx-auto h-14 w-14 text-rose-500" />
                                            <h3 className="text-xl font-extrabold">Pagamento não aprovado</h3>
                                            <p className="text-sm" style={{ color: theme.textMuted }}>O pedido não foi enviado para a loja. Tente novamente ou escolha outra forma de pagamento.</p>
                                            <button type="button" onClick={() => { setPixOrder(null); setPixStatus('PENDING'); setPaymentModalOpen(true); }} className="mt-4 rounded-xl px-6 py-3 text-sm font-bold text-white" style={{ backgroundColor: primary }}>Tentar outra forma de pagamento</button>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-600">
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                {pixOrder.payment_method === 'credito' || pixOrder.payment_method === 'debito' ? 'Aguardando confirmação do cartão...' : 'Aguardando pagamento Pix...'}
                                            </div>
                                            <div>
                                                <div className="text-xs" style={{ color: theme.textMuted }}>
                                                    Valor total a pagar
                                                </div>
                                                <div className="text-2xl font-extrabold mt-0.5" style={{ color: primary }}>
                                                    {formatBRL(pixOrder.total)}
                                                </div>
                                            </div>

                                            {pixOrder.qr_code_base64 && (
                                                <div className="bg-white p-4 rounded-2xl inline-block border border-slate-200 shadow-sm">
                                                    <img
                                                        src={
                                                            pixOrder.qr_code_base64.startsWith('data:')
                                                                ? pixOrder.qr_code_base64
                                                                : `data:image/png;base64,${pixOrder.qr_code_base64}`
                                                        }
                                                        alt="QR Code Pix"
                                                        className="w-52 h-52 mx-auto"
                                                    />
                                                </div>
                                            )}

                                            {pixOrder.copy_paste && (
                                                <div className="space-y-2 text-left">
                                                    <label className="block text-xs font-semibold" style={{ color: theme.textMuted }}>
                                                        Pix Copia e Cola
                                                    </label>
                                                    <div className="flex gap-2">
                                                        <input
                                                            type="text"
                                                            readOnly
                                                            value={pixOrder.copy_paste}
                                                            className="flex-1 px-3 py-2.5 rounded-xl border text-xs font-mono"
                                                            style={inputStyle}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={copyPixCode}
                                                            className="px-4 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                                                            style={{ backgroundColor: primary }}
                                                        >
                                                            {copiedPix ? (
                                                                <>
                                                                    <Check className="w-4 h-4" /> Copiado
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Copy className="w-4 h-4" /> Copiar
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Cart Items */}
                                    <div className="space-y-2.5">
                                        {cart.map((item) => (
                                            <div
                                                key={item.key}
                                                className="p-3 rounded-xl border flex items-center justify-between gap-3"
                                                style={{ borderColor: theme.border }}
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-bold truncate">{item.product.name}</div>
                                                    {item.complements.length > 0 && (
                                                        <div className="text-[11px]" style={{ color: theme.textMuted }}>
                                                            + {item.complements.map((c) => c.name).join(', ')}
                                                        </div>
                                                    )}
                                                    {item.notes && (
                                                        <div className="text-[11px] italic mt-0.5" style={{ color: theme.textMuted }}>
                                                            Obs: {item.notes}
                                                        </div>
                                                    )}
                                                    <div className="text-xs font-semibold mt-1" style={{ color: primary }}>
                                                        {formatBRL(item.unitPrice * item.quantity)}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => updateCartQty(item.key, -1)}
                                                        className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
                                                        style={{ borderColor: theme.border }}
                                                    >
                                                        {item.quantity === 1 ? (
                                                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                                        ) : (
                                                            <Minus className="w-3.5 h-3.5" />
                                                        )}
                                                    </button>
                                                    <span className="w-6 text-center text-xs font-bold">
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => updateCartQty(item.key, 1)}
                                                        className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
                                                        style={{ borderColor: theme.border }}
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Coupon */}
                                    <div className="space-y-2">
                                        <label className="text-xs font-bold flex items-center gap-1.5">
                                            <Ticket className="w-3.5 h-3.5" style={{ color: primary }} />
                                            Cupom de Desconto
                                        </label>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                value={couponCode}
                                                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                                placeholder="EX: BEMVINDO10"
                                                className="flex-1 px-3 py-2.5 rounded-xl border text-xs uppercase outline-none"
                                                style={inputStyle}
                                            />
                                            <button
                                                type="button"
 onClick={applyCoupon}
                                                disabled={couponLoading}
                                                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                                                style={{ backgroundColor: secondary }}
                                            >
                                                {couponLoading ? '...' : 'Aplicar'}
                                            </button>
                                        </div>
                                        {couponError && <p className="text-xs text-rose-500">{couponError}</p>}
                                                                                                                                                             {appliedCoupon && (
                                            <div className="flex items-center justify-between text-xs text-emerald-600 font-semibold">
                                                <span>Cupom {appliedCoupon.code} aplicado (-{formatBRL(discount)})</span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setAppliedCoupon(null);
                                                        setCouponCode('');
                                                    }}
                                                    className="underline cursor-pointer"
                                                >
                                                    Remover
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* Customer & Delivery Form */}
                                    <form ref={checkoutFormRef} id="digital-menu-checkout" onSubmit={(event) => event.preventDefault()} className="space-y-4">
                                        <div className="space-y-2.5">
                                            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.textMuted }}>
                                                Seus Dados (WhatsApp para acompanhar)
                                            </h3>
                                            <div className="grid grid-cols-2 gap-2.5">
                                                <input
                                                    type="text"
                                                    required
                                                    value={firstName}
                                                    onChange={(e) => setFirstName(e.target.value)}
                                                    placeholder="Nome *"
                                                    className="px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                                <input
                                                    type="text"
                                                    required
                                                    value={lastName}
                                                    onChange={(e) => setLastName(e.target.value)}
                                                    placeholder="Sobrenome *"
                                                    className="px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                            </div>
                                            <input
                                                type="tel"
                                                required
                                                value={whatsapp}
                                                onChange={(e) => setWhatsapp(maskPhone(e.target.value))}
                                                placeholder="WhatsApp (00) 00000-0000 *"
                                                className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                style={inputStyle}
                                            />
                                            <input
                                                type="text"
                                                value={cpf}
                                                onChange={(e) => {
                                                    setCpf(maskCPF(e.target.value));
                                                    setRequireCpfHighlight(false);
                                                }}
                                                placeholder={
                                                    requireCpfHighlight
                                                        ? 'CPF obrigatório para Pix (000.000.000-00) *'
                                                        : 'CPF (opcional, 000.000.000-00)'
                                                }
                                                className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${
                                                    requireCpfHighlight ? 'ring-2 ring-rose-500 border-rose-500' : ''
                                                }`}
                                                style={inputStyle}
                                            />
                                        </div>

                                        <div className="space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: theme.textMuted }}>
                                                    Endereço de Entrega
                                                </h3>
                                                {cepLoading && (
                                                    <span className="text-[11px] flex items-center gap-1" style={{ color: primary }}>
                                                        <Loader2 className="w-3 h-3 animate-spin" /> Buscando CEP...
                                                    </span>
                                                )}
                                            </div>
                                            <div className="grid grid-cols-3 gap-2.5">
                                                <input
                                                    type="text"
                                                    required
                                                    value={postalCode}
                                                    onChange={(e) => handleCepChange(e.target.value)}
                                                    placeholder="CEP 00000-000 *"
                                                    className="col-span-1 px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                                <input
                                                    type="text"
                                                    required
                                                    value={street}
                                                    onChange={(e) => {
                                                        invalidateFreight();
                                                        setStreet(e.target.value);
                                                    }}
                                                    placeholder="Rua / Avenida *"
                                                    className="col-span-2 px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                            </div>
                                            <div className="grid grid-cols-3 gap-2.5">
                                                <input
                                                    type="text"
                                                    required
                                                    value={number}
                                                    onChange={(e) => {
                                                        invalidateFreight();
                                                        setNumber(e.target.value);
                                                    }}
                                                    placeholder="Número *"
                                                    className="col-span-1 px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                                <input
                                                    type="text"
                                                    value={complement}
                                                    onChange={(e) => setComplement(e.target.value)}
                                                    placeholder="Apto / Bloco"
                                                    className="col-span-2 px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                            </div>
                                            <div className="grid grid-cols-5 gap-2.5">
                                                <input
                                                    type="text"
                                                    required
                                                    value={neighborhood}
                                                    onChange={(e) => {
                                                        invalidateFreight();
                                                        setNeighborhood(e.target.value);
                                                    }}
                                                    placeholder="Bairro *"
                                                    className="col-span-2 px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                                <input
                                                    type="text"
                                                    required
                                                    value={city}
                                                    onChange={(e) => {
                                                        invalidateFreight();
                                                        setCity(e.target.value);
                                                    }}
                                                    placeholder="Cidade *"
                                                    className="col-span-2 px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                    style={inputStyle}
                                                />
                                                <input
                                                    type="text"
                                                    required
                                                    maxLength={2}
                                                    value={stateUf}
                                                    onChange={(e) => {
                                                        invalidateFreight();
                                                        setStateUf(e.target.value.toUpperCase());
                                                    }}
                                                    placeholder="UF *"
                                                    className="col-span-1 px-3 py-2.5 rounded-xl border text-sm uppercase outline-none"
                                                    style={inputStyle}
                                                />
                                            </div>
                                            <input
                                                type="text"
                                                value={reference}
                                                onChange={(e) => setReference(e.target.value)}
                                                placeholder="Ponto de referência (opcional)"
                                                className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none"
                                                style={inputStyle}
                                            />

                                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => calculateFreight()}
                                                    disabled={freightLoading}
                                                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                                    style={{ borderColor: primary, color: primary }}
                                                >
                                                    <MapPin className="w-3.5 h-3.5" />
                                                    {freightLoading ? 'Calculando...' : 'Calcular Frete'}
                                                </button>
                                                {freightLabel && (
                                                    <span
                                                        className={`text-xs font-semibold ${
                                                            freightOutOfRange ? 'text-rose-500' : ''
                                                        }`}
                                                        style={!freightOutOfRange ? { color: theme.textMuted } : undefined}
                                                    >
                                                        {freightLabel}
                                                    </span>
                                                )}
                                            </div>
                                            {store.digital_menu_show_delivery_time && estimatedDeliveryMinutes !== null && (
                                                <p className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: theme.textMuted }}>
                                                    <Clock className="h-3.5 w-3.5 shrink-0" style={{ color: primary }} />
                                                    Previsão de entrega: {formatEstimatedDeliveryTime(estimatedDeliveryMinutes)}
                                                </p>
                                            )}
                                        </div>

                                        <textarea
                                            rows={2}
                                            value={orderNotes}
                                            onChange={(e) => setOrderNotes(e.target.value)}
                                            placeholder="Observações gerais do pedido (opcional)"
                                            className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                                            style={inputStyle}
                                        />

                                        <div
                                            className="p-3.5 rounded-xl border space-y-1.5 text-sm"
                                            style={{
                                                backgroundColor: theme.surfaceMuted,
                                                borderColor: theme.border,
                                            }}
                                        >
                                            <div className="flex justify-between text-xs">
                                                <span>Subtotal</span>
                                                <span>{formatBRL(subtotal)}</span>
                                            </div>
                                            {discount > 0 && (
                                                <div className="flex justify-between text-xs text-emerald-600 font-semibold">
                                                    <span>Desconto</span>
                                                    <span>- {formatBRL(discount)}</span>
                                                </div>
                                            )}
                                            <div className="flex justify-between text-xs">
                                                <span>Entrega</span>
                                                <span>
                                                    {freightCalculated ? formatBRL(freightFee) : 'A calcular'}
                                                </span>
                                            </div>
                                            <div
                                                className="flex justify-between font-extrabold text-base pt-1.5 border-t"
                                                style={{ borderColor: theme.border }}
                                            >
                                                <span>Total</span>
                                                <span style={{ color: primary }}>{formatBRL(total)}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 text-[11px] pt-1" style={{ color: theme.textMuted }}>
                                                <QrCode className="w-3.5 h-3.5" style={{ color: primary }} />
                                                Selecione a forma de pagamento na próxima etapa.
                                            </div>
                                        </div>

                                        {!paymentMethods.pix && !paymentMethods.debit && !paymentMethods.credit && !paymentMethods.cash && (
                                            <p className="text-xs text-rose-500 font-semibold">
                                                Esta loja ainda não configurou formas de pagamento para o cardápio.
                                            </p>
                                        )}

                                        {checkoutError && (
                                            <p className="text-xs text-rose-500 font-semibold">{checkoutError}</p>
                                        )}

                                        <button
                                            type="button"
                                            onClick={openPaymentModal}
                                            disabled={submitting || !isOpenNow || freightOutOfRange || (!paymentMethods.pix && !paymentMethods.debit && !paymentMethods.credit && !paymentMethods.cash)}
                                            className="w-full py-3.5 rounded-xl text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                                            style={{ backgroundColor: primary }}
                                        >
                                            <CreditCard className="w-4 h-4" />
                                            {submitting ? 'Processando...' : `Escolher pagamento · ${formatBRL(total)}`}
                                        </button>
                                    </form>

                                    {paymentModalOpen && createPortal(
                                        <div className="fixed inset-0 z-[70] h-[100dvh] w-full overflow-y-auto bg-slate-950/60 backdrop-blur-sm">
                                            <div className="min-h-full w-full border-0 p-5 shadow-2xl sm:p-8" style={{ backgroundColor: theme.surface, borderColor: theme.border }}>
                                                <div className="mb-4 flex items-start justify-between gap-3">
                                                    <div>
                                                        <h3 className="text-lg font-extrabold">Como deseja pagar?</h3>
                                                        <p className="mt-1 text-xs" style={{ color: theme.textMuted }}>Pedido {formatBRL(total)} · escolha uma opção disponível pela loja</p>
                                                    </div>
                                                    <button type="button" aria-label="Fechar formas de pagamento" onClick={() => setPaymentModalOpen(false)} className="rounded-xl p-2 hover:bg-black/5"><X className="h-5 w-5" /></button>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2">
                                                    {paymentMethods.pix && <button type="button" aria-pressed={selectedPaymentMethod === 'pix'} onClick={() => setSelectedPaymentMethod('pix')} className="rounded-xl border px-3 py-3 text-sm font-bold" style={{ borderColor: selectedPaymentMethod === 'pix' ? primary : theme.border, color: selectedPaymentMethod === 'pix' ? primary : theme.text }}><QrCode className="mx-auto mb-1 h-5 w-5" />PIX</button>}
                                                    {paymentMethods.debit && <button type="button" aria-pressed={selectedPaymentMethod === 'debito'} onClick={() => { setSelectedPaymentMethod('debito'); setCardInstallments(1); }} className="rounded-xl border px-3 py-3 text-sm font-bold" style={{ borderColor: selectedPaymentMethod === 'debito' ? primary : theme.border, color: selectedPaymentMethod === 'debito' ? primary : theme.text }}><CreditCard className="mx-auto mb-1 h-5 w-5" />Débito</button>}
                                                    {paymentMethods.credit && <button type="button" aria-pressed={selectedPaymentMethod === 'credito'} onClick={() => setSelectedPaymentMethod('credito')} className="rounded-xl border px-3 py-3 text-sm font-bold" style={{ borderColor: selectedPaymentMethod === 'credito' ? primary : theme.border, color: selectedPaymentMethod === 'credito' ? primary : theme.text }}><CreditCard className="mx-auto mb-1 h-5 w-5" />Crédito</button>}
                                                    {paymentMethods.cash && <button type="button" aria-pressed={selectedPaymentMethod === 'dinheiro'} onClick={() => setSelectedPaymentMethod('dinheiro')} className="rounded-xl border px-3 py-3 text-sm font-bold" style={{ borderColor: selectedPaymentMethod === 'dinheiro' ? primary : theme.border, color: selectedPaymentMethod === 'dinheiro' ? primary : theme.text }}><Banknote className="mx-auto mb-1 h-5 w-5" />Dinheiro</button>}
                                                </div>

                                                {selectedPaymentMethod === 'dinheiro' && paymentMethods.cash && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Pagamento na entrega: deixe o dinheiro separado para pagar ao entregador.</p>}
                                                {(selectedPaymentMethod === 'debito' || selectedPaymentMethod === 'credito') && !paymentMethods.auto_charge && <p className="mt-4 rounded-xl bg-sky-50 p-3 text-sm font-semibold text-sky-900">O cartão será pago na entrega. A loja não está cobrando o cartão agora.</p>}
                                                {(selectedPaymentMethod === 'debito' || selectedPaymentMethod === 'credito') && paymentMethods.auto_charge && !paymentMethods.mp_public_key && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-800">A loja precisa concluir a configuração segura do Mercado Pago para cobrar cartões online.</p>}

                                                {selectedPaymentMethod === 'credito' && paymentMethods.auto_charge && paymentMethods.mp_public_key && (
                                                    <div className="mt-4 space-y-2">
                                                        <label className="block text-xs font-bold" htmlFor="menu-credit-installments">Parcelas no crédito</label>
                                                        <select id="menu-credit-installments" value={cardInstallments} onChange={(event) => setCardInstallments(Number(event.target.value))} className="w-full rounded-xl border px-3 py-2.5 text-sm" style={inputStyle}>
                                                            {Array.from({ length: Math.max(1, paymentMethods.credit_max_installments) }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}x {count === 1 ? 'sem acréscimo' : `· ${formatBRL((total + total * paymentMethods.credit_interest_percent * (count - 1) / 100) / count)} por parcela`}</option>)}
                                                        </select>
                                                        {paymentMethods.credit_interest_percent > 0 && <p className="text-[11px]" style={{ color: theme.textMuted }}>Acréscimo de {paymentMethods.credit_interest_percent}% por parcela adicional.</p>}
                                                    </div>
                                                )}

                                                {(selectedPaymentMethod === 'debito' || selectedPaymentMethod === 'credito') && paymentMethods.auto_charge && paymentMethods.mp_public_key && (
                                                    <div className="mt-4 rounded-2xl border p-3" style={{ borderColor: theme.border }}>
                                                        <div className="mb-3 flex justify-between text-sm font-extrabold"><span>Total no cartão</span><span style={{ color: primary }}>{formatBRL(paymentTotal)}</span></div>
                                                        {paymentTotal < (paymentMethods.credit_min_amount ?? 5) ? (
                                                            <p className="rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">O valor mínimo para cartão nesta loja é {formatBRL(paymentMethods.credit_min_amount ?? 5)}. Escolha outra forma de pagamento ou adicione itens.</p>
                                                        ) : (
                                                            <MercadoPagoCardPayment
                                                                publicKey={paymentMethods.mp_public_key}
                                                                amount={paymentTotal}
                                                                paymentMethod={selectedPaymentMethod}
                                                                installments={selectedPaymentMethod === 'debito' ? 1 : cardInstallments}
                                                                onSubmit={submitCardPayment}
                                                                onError={setCheckoutError}
                                                            />
                                                        )}
                                                    </div>
                                                )}

                                                {checkoutError && <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">{checkoutError}</p>}

                                                {!((selectedPaymentMethod === 'debito' || selectedPaymentMethod === 'credito') && paymentMethods.auto_charge) && (
                                                    <button type="button" onClick={() => void submitDeliveryOrder()} disabled={submitting || !isOpenNow || freightOutOfRange} className="mt-4 w-full rounded-xl py-3.5 text-sm font-extrabold text-white disabled:opacity-50" style={{ backgroundColor: primary }}>
                                                        {submitting ? 'Enviando pedido...' : selectedPaymentMethod === 'pix' ? `Gerar Pix · ${formatBRL(total)}` : 'Confirmar pedido para pagar na entrega'}
                                                    </button>
                                                )}
                                            </div>
                                        </div>,
                                        document.body
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
