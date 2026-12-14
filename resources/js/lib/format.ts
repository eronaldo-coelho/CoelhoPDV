import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { CustomerSegment, OrderStatus, PaymentMethod } from '@/types';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function formatBRL(value: number | string | null | undefined): string {
    const num = Number(value ?? 0);
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
    }).format(Number.isFinite(num) ? num : 0);
}

export function formatDateTime(dateStr: string | null | undefined): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    }).format(d);
}

export function formatTimeAgo(dateStr: string | null | undefined): string {
    if (!dateStr) return 'Nunca';
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Agora';
    if (mins < 60) return `${mins} min atrás`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h atrás`;
    const days = Math.floor(hours / 24);
    return `${days}d atrás`;
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
    pix: 'PIX',
    credito: 'Crédito',
    debito: 'Débito',
    dinheiro: 'Dinheiro',
};

export const STATUS_META: Record<OrderStatus, { label: string; badge: string }> = {
    completed: { label: 'Concluído', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    pending: { label: 'Novo Pedido', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    preparing: { label: 'Em Preparo', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
    out_for_delivery: { label: 'Em Rota', badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
    delivered: { label: 'Entregue', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    cancelled: { label: 'Cancelado', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

export const SEGMENT_META: Record<CustomerSegment, { label: string; badge: string }> = {
    vip: { label: 'VIP', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
    recorrente: { label: 'Recorrente', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
    novo: { label: 'Novo', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/35' },
    inativo: { label: 'Inativo', badge: 'bg-slate-500/15 text-slate-300 border-slate-500/35' },
};
