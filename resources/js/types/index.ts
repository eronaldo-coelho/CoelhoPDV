export interface Category {
    id: number;
    name: string;
    slug: string;
    color: string;
    icon: string;
    sort_order: number;
}

export interface Product {
    id: number;
    category_id: number | null;
    category?: Category | null;
    name: string;
    sku: string;
    barcode: string | null;
    description: string | null;
    price: number;
    cost_price: number;
    stock_quantity: number;
    min_stock: number;
    unit: string;
    track_stock: boolean;
    is_active: boolean;
    badge_color: string;
}

export type CustomerSegment = 'vip' | 'recorrente' | 'novo' | 'inativo';

export interface Customer {
    id: number;
    name: string;
    phone: string | null;
    email: string | null;
    document: string | null;
    address: string | null;
    neighborhood: string | null;
    city: string | null;
    notes: string | null;
    segment: CustomerSegment;
    loyalty_points: number;
    total_spent: number;
    orders_count: number;
    last_order_at: string | null;
    orders?: Order[];
}

export interface OrderItem {
    id: number;
    order_id: number;
    product_id: number | null;
    product_name: string;
    quantity: number;
    unit_price: number;
    total_price: number;
}

export type OrderChannel = 'pdv' | 'delivery';
export type OrderStatus =
    | 'completed'
    | 'pending'
    | 'preparing'
    | 'out_for_delivery'
    | 'delivered'
    | 'cancelled';
export type PaymentMethod = 'pix' | 'credito' | 'debito' | 'dinheiro';

export interface Order {
    id: number;
    code: string;
    customer_id: number | null;
    customer?: Customer | null;
    channel: OrderChannel;
    status: OrderStatus;
    payment_method: PaymentMethod;
    subtotal: number;
    discount: number;
    delivery_fee: number;
    total: number;
    amount_paid: number;
    change_amount: number;
    delivery_address: string | null;
    delivery_neighborhood: string | null;
    driver_name: string | null;
    notes: string | null;
    created_at: string;
    items?: OrderItem[];
}

export interface StockMovement {
    id: number;
    product_id: number;
    product?: { id: number; name: string; sku: string };
    type: 'in' | 'out' | 'adjustment' | 'sale';
    quantity: number;
    previous_stock: number;
    new_stock: number;
    reason: string | null;
    reference: string | null;
    created_at: string;
}

export interface SharedPageProps {
    appName: string;
    flash: {
        success: string | null;
        error: string | null;
        lastOrder: Order | null;
    };
    badges: {
        activeDeliveries: number;
        lowStock: number;
    };
    [key: string]: unknown;
}
