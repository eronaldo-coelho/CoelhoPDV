import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import DeliveryNotificationModal from '@/components/DeliveryNotificationModal';
import SuccessSavedModal from '@/components/SuccessSavedModal';
import {
    LayoutDashboard,
    ShoppingCart,
    Wallet,
    Truck,
    MapPin,
    Users,
    Package,
    Layers,
    Settings,
    LogOut,
    Menu,
    X,
    CheckCircle2,
    AlertCircle,
    FileText,
    Bell,
    ChevronDown,
    Plus,
    Store,
    AlertTriangle,
    UserPlus,
    FolderPlus,
    List,
    MessageCircle,
    QrCode,
    Bot,
    Search,
    PanelLeftClose,
    PanelLeftOpen,
    Command,
    ChevronRight,
    Sparkles,
    CornerDownLeft,
    Clock,
    Ticket,
    Globe,
    Image,
    ClipboardList,
    ChefHat,
    ClipboardCheck,
    Printer,
    CreditCard,
    BarChart3,
} from 'lucide-react';
import CoelhoPDVLogo from './CoelhoPDVLogo';

interface StoreData {
    id: number;
    document_type: 'cpf' | 'cnpj';
    document_number: string;
    legal_name: string;
    trade_name?: string | null;
    display_name: string;
    logo_url?: string | null;
}

interface PageProps {
    auth: {
        user: { id: number; name: string; login?: string; email?: string; role: string; role_name?: string; is_admin?: boolean } | null;
        store: StoreData | null;
        permissions?: string[];
    };
    flash?: {
        success?: string | null;
        error?: string | null;
        lastOrder?: unknown;
    };
    badges?: {
        activeDeliveries: number;
        lowStock: number;
    };
    printerConfig?: {
        pdv_printer?: string | null;
        delivery_printer?: string | null;
        kitchen_printer?: string | null;
        paper_width?: string | null;
        auto_print?: boolean;
    } | null;
    [key: string]: unknown;
}

interface AppLayoutProps {
    title?: string;
    children: React.ReactNode;
}

interface SubNavItem {
    label: string;
    href: string;
    icon?: React.ComponentType<{ className?: string }>;
    keywords?: string;
    permission?: string;
}

interface NavGroup {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    href?: string;
    badge?: number;
    badgeColor?: string;
    matchPrefixes?: string[];
    keywords?: string;
    permission?: string;
    children?: SubNavItem[];
}

export default function AppLayout({ title, children }: AppLayoutProps) {
    const { url, props } = usePage<PageProps>();
    const { auth, flash, badges, printerConfig } = props;
    const store = auth?.store;

    // Normaliza a URL atual sem query string (?page=2, etc.)
    const currentPath = useMemo(() => url.split('?')[0] || '/', [url]);

    // Estados de UI
    const [mobileOpen, setMobileOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
        if (typeof window === 'undefined') return false;
        return localStorage.getItem('coelhopdv:sidebar_collapsed') === 'true';
    });
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [commandOpen, setCommandOpen] = useState(false);
    const [commandQuery, setCommandQuery] = useState('');
    const [selectedCommandIndex, setSelectedCommandIndex] = useState(0);
    const [hoveredGroupId, setHoveredGroupId] = useState<string | null>(null);
    const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [successModalOpen, setSuccessModalOpen] = useState(false);
    const [successModalKey, setSuccessModalKey] = useState(0);

    const showBrasiliaClock = currentPath.startsWith('/pdv') || currentPath.startsWith('/delivery') || currentPath.startsWith('/mesas');
    const [brasiliaTime, setBrasiliaTime] = useState<string>(() =>
        new Intl.DateTimeFormat('pt-BR', {
            timeZone: 'America/Sao_Paulo',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        }).format(new Date())
    );

    useEffect(() => {
        if (!showBrasiliaClock) return;
        const formatNow = () =>
            new Intl.DateTimeFormat('pt-BR', {
                timeZone: 'America/Sao_Paulo',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
            }).format(new Date());

        setBrasiliaTime(formatNow());
        const interval = window.setInterval(() => {
            setBrasiliaTime(formatNow());
        }, 1000);

        return () => window.clearInterval(interval);
    }, [showBrasiliaClock]);

    const notifRef = useRef<HTMLDivElement>(null);
    const userMenuRef = useRef<HTMLDivElement>(null);
    const commandInputRef = useRef<HTMLInputElement>(null);

    const activeDeliveries = badges?.activeDeliveries || 0;
    const lowStock = badges?.lowStock || 0;
    const totalNotifications = activeDeliveries + lowStock;

    const permissions = auth?.permissions ?? [];
    const hasPerm = useCallback(
        (perm?: string) => !perm || permissions.includes(perm),
        [permissions]
    );

    // Estrutura de Navegação Centralizada
    const navGroups: NavGroup[] = useMemo(() => {
        const raw: NavGroup[] = [
            {
                id: 'dashboard',
                label: 'Início',
                href: '/',
                icon: LayoutDashboard,
                permission: 'dashboard',
                keywords: 'dashboard resumo vendas metricas',
            },
            {
                id: 'pdv',
                label: 'PDV & Caixa',
                icon: ShoppingCart,
                matchPrefixes: ['/pdv', '/caixa'],
                children: [
                    { label: 'PDV', href: '/pdv', icon: ShoppingCart, permission: 'pdv', keywords: 'vender balcao f2 frente de caixa' },
                    { label: 'Caixa', href: '/caixa', icon: Wallet, permission: 'caixa', keywords: 'sangria suprimento fechamento fluxo' },
                    { label: 'Vendas / Histórico', href: '/vendas', icon: Clock, permission: 'sales.history', keywords: 'vendas historico consultar imprimir reimprimir cancelar' },
                    { label: 'Relatório do PDV', href: '/relatorios/pdv', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio vendas balcao caixa frente' },
                    { label: 'Relatório do Caixa', href: '/relatorios/caixa', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio movimentos caixa sangria suprimento fechamento' },
                ],
            },
            {
                id: 'restaurant',
                label: 'Salão',
                icon: ClipboardList,
                matchPrefixes: ['/mesas', '/cozinha', '/garcom'],
                children: [
                    { label: 'Mesas e Comandas', href: '/mesas', icon: ClipboardList, permission: 'salao', keywords: 'garcom salao mesa comanda kts' },
                    { label: 'Cozinha (KDS)', href: '/cozinha', icon: ChefHat, permission: 'cozinha', keywords: 'preparo pedidos cozinha kds' },
                    { label: 'Pedidos para Entregar', href: '/garcom', icon: ClipboardCheck, permission: 'garcom', keywords: 'garcom entrega pronto mesa comanda' },
                    { label: 'Relatório do Salão', href: '/relatorios/salao', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio mesas comandas vendas salao' },
                ],
            },
            {
                id: 'delivery',
                label: 'Delivery',
                icon: Truck,
                badge: activeDeliveries,
                badgeColor: 'bg-amber-500 text-slate-950',
                matchPrefixes: ['/delivery'],
                children: [
                    { label: 'Pedidos', href: '/delivery', icon: List, permission: 'delivery', keywords: 'entregas fila cozinha painel' },
                    { label: 'Painel do Entregador', href: '/delivery/painel-entregador', icon: Truck, permission: 'delivery.drivers', keywords: 'pronto saiu entrega entregue rota motorista' },
                    { label: 'Novo Pedido', href: '/delivery/novo', icon: Plus, permission: 'delivery', keywords: 'telefone balcao f4 manual' },
                    { label: 'Áreas e Taxas', href: '/delivery/area', icon: MapPin, permission: 'delivery', keywords: 'bairros frete km entrega' },
                    { label: 'Relatório do Delivery', href: '/relatorios/delivery', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio delivery entregas vendas frete' },
                ],
            },
            {
                id: 'inventory',
                label: 'Catálogo & Estoque',
                icon: Package,
                badge: lowStock,
                badgeColor: 'bg-rose-500 text-white',
                matchPrefixes: ['/estoque'],
                permission: 'inventory',
                children: [
                    { label: 'Produtos', href: '/estoque', icon: Package, permission: 'inventory', keywords: 'itens preco todos' },
                    { label: 'Complementos', href: '/estoque/complementos', icon: Layers, permission: 'inventory', keywords: 'bordas sabores opcoes adicionais' },
                    { label: 'Novo Produto', href: '/estoque/produtos/criar', icon: Plus, permission: 'inventory', keywords: 'cadastrar item' },
                    { label: 'Nova Categoria', href: '/estoque/categorias/criar', icon: FolderPlus, permission: 'inventory', keywords: 'secao grupo' },
                    { label: 'Relatório de Estoque', href: '/relatorios/estoque', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio estoque custos giro movimentacoes produtos baixo' },
                ],
            },
            {
                id: 'crm',
                label: 'Clientes (CRM)',
                icon: Users,
                matchPrefixes: ['/crm'],
                permission: 'customers',
                children: [
                    { label: 'Clientes', href: '/crm', icon: Users, permission: 'customers', keywords: 'fidelidade historico base' },
                    { label: 'Novo Cliente', href: '/crm/clientes/criar', icon: UserPlus, permission: 'customers', keywords: 'novo contato cadastrar' },
                    { label: 'Recuperação WhatsApp', href: '/crm/recuperacao', icon: MessageCircle, permission: 'customers', keywords: 'recuperar inativos cupom whatsapp campanha' },
                    { label: 'Relatório de Clientes', href: '/relatorios/crm', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio crm clientes recorrencia ltv segmentos' },
                ],
            },
            {
                id: 'coupons',
                label: 'Cupons',
                icon: Ticket,
                matchPrefixes: ['/cupons'],
                permission: 'coupons',
                children: [
                    { label: 'Todos os Cupons', href: '/cupons', icon: Ticket, permission: 'coupons', keywords: 'desconto promocao codigo voucher' },
                    { label: 'Novo Cupom', href: '/cupons/criar', icon: Plus, permission: 'coupons', keywords: 'criar cupom porcentagem desconto' },
                    { label: 'Relatório de Cupons', href: '/relatorios/cupons', icon: BarChart3, permission: 'dashboard', keywords: 'relatorio cupons descontos redencoes conversao' },
                ],
            },
            {
                id: 'purchasing',
                label: 'Compras / Fornecedores',
                icon: Package,
                matchPrefixes: ['/compras'],
                permission: 'purchasing',
                children: [
                    { label: 'Fornecedores e Entradas', href: '/compras', icon: Package, permission: 'purchasing', keywords: 'fornecedores compras nota entrada estoque custo recebimento' },
                ],
            },
            {
                id: 'fiscal',
                label: 'Fiscal',
                icon: FileText,
                matchPrefixes: ['/nfe'],
                permission: 'nfe',
                children: [
                    { label: 'Notas Emitidas (NFC-e)', href: '/nfe', icon: FileText, permission: 'nfe', keywords: 'notas emitidas nfce xml danfe fiscal' },
                ],
            },
            {
                id: 'activity-logs',
                label: 'Auditoria / Segurança',
                icon: ClipboardCheck,
                matchPrefixes: ['/auditoria'],
                permission: 'activity.logs',
                children: [
                    { label: 'Logs de Atividades', href: '/auditoria', icon: ClipboardCheck, permission: 'activity.logs', keywords: 'auditoria seguranca logs atividades cancelamento alteracao caixa' },
                ],
            },
            {
                id: 'whatsapp',
                label: 'WhatsApp',
                icon: MessageCircle,
                matchPrefixes: ['/whatsapp'],
                permission: 'whatsapp',
                children: [
                    { label: 'QR Code', href: '/whatsapp', icon: QrCode, permission: 'whatsapp', keywords: 'aparelho desconectado conexao' },
                    { label: 'Robô IA', href: '/whatsapp/bot', icon: Bot, permission: 'whatsapp', keywords: 'automacao mensagens atendimento' },
                ],
            },
            {
                id: 'digital-menu',
                label: 'Cardápio Digital',
                icon: Globe,
                matchPrefixes: ['/cardapio-digital'],
                children: [
                    { label: 'Configurações', href: '/cardapio-digital/configuracoes', icon: Settings, permission: 'digital_menu.settings', keywords: 'cardapio digital tema cores link dominio slug pedido prazo pagamento' },
                    { label: 'Banners', href: '/cardapio-digital/banners', icon: Image, permission: 'digital_menu.banners', keywords: 'banner campanha arte imagem promocao produto whatsapp link ordem' },
                ],
            },
            {
                id: 'settings',
                label: 'Configurações',
                icon: Settings,
                matchPrefixes: ['/configuracoes'],
                children: [
                    { label: 'Minha Loja', href: '/configuracoes', icon: Store, permission: 'settings.store', keywords: 'logo horario dados identidade' },
                    { label: 'Impressoras', href: '/configuracoes/impressoras', icon: Printer, permission: 'settings.store', keywords: 'impressora termica pdv delivery comanda mesas' },
                    { label: 'Usuários', href: '/configuracoes/usuarios', icon: Users, permission: 'settings.users', keywords: 'equipe permissoes login funcoes' },
                    { label: 'Planos', href: '/configuracoes/planos', icon: Sparkles, permission: 'settings.plans', keywords: 'plano assinatura' },
                    { label: 'Fiscal (NFC-e)', href: '/configuracoes/fiscal', icon: FileText, permission: 'nfe', keywords: 'certificado ncm cnpj configuracao' },
                    { label: 'Formas de Pagamento', href: '/configuracoes/pagamentos', icon: CreditCard, permission: 'settings.payments', keywords: 'pagamento pix cartao dinheiro parcela mercado pago' },
                ],
            },
        ];

        return raw
            .filter((g) => hasPerm(g.permission))
            .map((g) => ({
                ...g,
                children: g.children?.filter((c) => hasPerm(c.permission)),
            }))
            .filter((g) => !g.children || g.children.length > 0);
    }, [activeDeliveries, lowStock, hasPerm]);

    // Lista achatada para a Command Palette (Ctrl+K)
    const commandItems = useMemo(() => {
        const items: { label: string; group: string; href: string; icon: React.ComponentType<{ className?: string }>; keywords: string }[] = [];
        navGroups.forEach((group) => {
            if (group.href) {
                items.push({
                    label: group.label,
                    group: 'Navegação',
                    href: group.href,
                    icon: group.icon,
                    keywords: `${group.label} ${group.keywords || ''}`.toLowerCase(),
                });
            }
            group.children?.forEach((sub) => {
                items.push({
                    label: sub.label,
                    group: group.label,
                    href: sub.href,
                    icon: sub.icon || group.icon,
                    keywords: `${group.label} ${sub.label} ${sub.keywords || ''}`.toLowerCase(),
                });
            });
        });
        return items;
    }, [navGroups]);

    const filteredCommands = useMemo(() => {
        const q = commandQuery.trim().toLowerCase();
        if (!q) return commandItems;
        return commandItems.filter((item) => item.keywords.includes(q));
    }, [commandItems, commandQuery]);

    // Breadcrumb dinâmico baseado na rota ativa
    const activeBreadcrumb = useMemo(() => {
        if (currentPath === '/') return ['Início'];
        for (const group of navGroups) {
            if (group.children) {
                const exactSub = group.children.find((sub) => sub.href === currentPath);
                if (exactSub) return [group.label, exactSub.label];
                if (group.matchPrefixes?.some((p) => currentPath.startsWith(p))) {
                    return [group.label];
                }
            }
        }
        return [];
    }, [currentPath, navGroups]);

    // Grupos abertos na sidebar
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
        const initial: Record<string, boolean> = {};
        navGroups.forEach((group) => {
            if (group.matchPrefixes?.some((prefix) => currentPath.startsWith(prefix))) {
                initial[group.id] = true;
            }
        });
        return initial;
    });

    useEffect(() => {
        setOpenGroups((prev) => {
            const next = { ...prev };
            navGroups.forEach((group) => {
                if (group.matchPrefixes?.some((prefix) => currentPath.startsWith(prefix))) {
                    next[group.id] = true;
                }
            });
            return next;
        });
        setMobileOpen(false);
    }, [currentPath, navGroups]);

    // Persistência do estado recolhido da sidebar
    const toggleSidebarCollapse = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('coelhopdv:sidebar_collapsed', String(next));
            return next;
        });
    };

    // Modal global de "salvo com sucesso" (fecha sozinho após 3s) a partir do Flash
    // Não exibe quando há lastOrder (PDV/Delivery já abre a modal de emitir/imprimir cupom)
    useEffect(() => {
        if (flash?.success && !flash?.lastOrder) {
            setSuccessModalKey((k) => k + 1);
            setSuccessModalOpen(true);
        }
    }, [flash?.success, flash?.lastOrder]);

    const handleCloseSuccessModal = useCallback(() => {
        setSuccessModalOpen(false);
    }, []);

    // Toast de erro para Flash Messages (some após 5s)
    useEffect(() => {
        if (flash?.error) {
            setToast({ type: 'error', text: flash.error });
            const t = setTimeout(() => setToast(null), 5000);
            return () => clearTimeout(t);
        }
    }, [flash?.error]);

    useEffect(() => {
        const handleCustomSaved = () => {
            setSuccessModalKey((k) => k + 1);
            setSuccessModalOpen(true);
        };
        window.addEventListener('coelhopdv:saved', handleCustomSaved);
        return () => window.removeEventListener('coelhopdv:saved', handleCustomSaved);
    }, []);

    useEffect(() => {
        const handleCustomError = (event: Event) => {
            const detail = (event as CustomEvent<unknown>).detail;
            const text = typeof detail === 'string' ? detail : 'Não foi possível concluir. Tente novamente.';
            setToast({ type: 'error', text });
            window.setTimeout(() => setToast(null), 5000);
        };

        window.addEventListener('coelhopdv:error', handleCustomError);
        return () => window.removeEventListener('coelhopdv:error', handleCustomError);
    }, []);

    // Clique fora para fechar dropdowns
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
                setNotificationsOpen(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Atalhos globais de teclado para produtividade do lojista (Ctrl+K, F2, F4, Esc)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            const isTyping =
                target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.isContentEditable;

            // Ctrl+K ou Cmd+K abre busca rápida
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandOpen((prev) => !prev);
                setCommandQuery('');
                setSelectedCommandIndex(0);
                return;
            }

            if (e.key === 'Escape') {
                setCommandOpen(false);
                setNotificationsOpen(false);
                setUserMenuOpen(false);
                setMobileOpen(false);
                return;
            }

            // Atalhos rápidos de balcão apenas quando não estiver digitando em campos
            if (!isTyping && !commandOpen) {
                if (e.key === 'F2') {
                    e.preventDefault();
                    router.visit('/pdv');
                } else if (e.key === 'F4') {
                    e.preventDefault();
                    router.visit('/delivery/novo');
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [commandOpen]);

    // Foco automático no input da Command Palette
    useEffect(() => {
        if (commandOpen) {
            setTimeout(() => commandInputRef.current?.focus(), 10);
        }
    }, [commandOpen]);

    const handleCommandKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedCommandIndex((prev) =>
                filteredCommands.length > 0 ? (prev + 1) % filteredCommands.length : 0
            );
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedCommandIndex((prev) =>
                filteredCommands.length > 0
                    ? (prev - 1 + filteredCommands.length) % filteredCommands.length
                    : 0
            );
        } else if (e.key === 'Enter' && filteredCommands[selectedCommandIndex]) {
            e.preventDefault();
            const chosen = filteredCommands[selectedCommandIndex];
            setCommandOpen(false);
            router.visit(chosen.href);
        }
    };

    const toggleGroup = useCallback((id: string) => {
        setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
    }, []);

    const themeVars = {
        '--store-primary': 'var(--brand-primary)',
        '--store-bg': 'var(--app-background)',
        '--store-sidebar': 'var(--brand-sidebar)',
        '--store-accent': 'var(--brand-accent)',
    } as React.CSSProperties;

    const handleLogout = () => {
        router.post('/logout');
    };

    const userInitials = (auth?.user?.name || 'OP')
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    useEffect(() => {
        if (!auth?.user) return;

        localStorage.setItem('coelhopdv:printer_pdv', printerConfig?.pdv_printer ?? '');
        localStorage.setItem('coelhopdv:printer_delivery', printerConfig?.delivery_printer ?? '');
        localStorage.setItem('coelhopdv:printer_kitchen', printerConfig?.kitchen_printer ?? '');
        localStorage.setItem('coelhopdv:thermal_paper_width', printerConfig?.paper_width ?? '80mm');
    }, [auth?.user?.id, printerConfig]);

    useEffect(() => {
        if (!auth?.user) return;

        const timer = window.setInterval(() => {
            router.reload({ only: ['printerConfig'] });
        }, 8000);

        return () => window.clearInterval(timer);
    }, [auth?.user?.id]);

    return (
        <div
            style={{ ...themeVars, backgroundColor: 'var(--store-bg)' }}
            className="app-shell min-h-dvh flex text-slate-800 antialiased selection:bg-violet-500/20"
        >
            {/* Mobile Backdrop */}
            {mobileOpen && (
                <div
                    onClick={() => setMobileOpen(false)}
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 md:hidden transition-opacity"
                />
            )}

            {/* Sidebar */}
            <aside
                style={{ background: 'linear-gradient(180deg, #3b1578 0%, #2a0e5a 100%)' }}
                className={`fixed inset-y-0 left-0 z-50 flex flex-col text-white shadow-2xl border-r border-white/10 transition-all duration-300 ease-out
                    ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
                    md:translate-x-0
                    ${sidebarCollapsed ? 'md:w-20' : 'w-68'}
                `}
            >
                {/* Store Header / Brand */}
                <div className="h-16 px-3.5 border-b border-white/10 flex items-center justify-between shrink-0">
                    <Link
                        href="/"
                        className={`flex items-center gap-3 min-w-0 group ${
                            sidebarCollapsed ? 'md:justify-center md:w-full' : ''
                        }`}
                    >
                        <div className="relative shrink-0">
                            {store?.logo_url ? (
                                <img
                                    src={store.logo_url}
                                    alt={store.display_name}
                                    className="w-10 h-10 rounded-full object-cover bg-white shadow-md ring-2 ring-white/20 group-hover:ring-white/45 transition-all"
                                />
                            ) : (
                                <CoelhoPDVLogo iconClassName="w-10 h-10 shrink-0 drop-shadow-sm" />
                            )}
                            {/* Indicador de Loja Online/Ativa */}
                            <span
                                title="Sistema Operacional"
                                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#3b1578]"
                            />
                        </div>

                        {!sidebarCollapsed && (
                            <div className="min-w-0 flex-1">
                                <h1 className="font-bold text-sm leading-tight truncate text-white group-hover:text-white/90">
                                    {store?.display_name || 'Minha Loja'}
                                </h1>
                                <p className="text-[11px] text-white/55 truncate mt-0.5 font-mono">
                                    {store?.document_type?.toUpperCase()} {store?.document_number}
                                </p>
                            </div>
                        )}
                    </Link>

                    <button
                        onClick={() => setMobileOpen(false)}
                        className="md:hidden p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                        aria-label="Fechar menu"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Atalho rápido de busca dentro da Sidebar (quando expandida) */}
                {!sidebarCollapsed && (
                    <div className="px-3 pt-3 pb-1">
                        <button
                            type="button"
                            onClick={() => {
                                setCommandOpen(true);
                                setCommandQuery('');
                                setSelectedCommandIndex(0);
                            }}
                            className="w-full flex items-center justify-between px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/16 border border-white/12 text-white/75 hover:text-white text-xs transition-all cursor-pointer"
                        >
                            <span className="flex items-center gap-2 truncate">
                                <Search className="w-3.5 h-3.5 shrink-0" />
                                <span>Ir para...</span>
                            </span>
                            <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-black/30 rounded border border-white/10 text-white/70">
                                Ctrl K
                            </kbd>
                        </button>
                    </div>
                )}

                {/* Navigation */}
                <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto overflow-x-visible">
                    {navGroups.map((group) => {
                        const Icon = group.icon;

                        // Item direto (sem submenu)
                        if (!group.children && group.href) {
                            const isActive =
                                group.href === '/'
                                    ? currentPath === '/'
                                    : currentPath.startsWith(group.href);

                            return (
                                <Link
                                    key={group.id}
                                    href={group.href}
                                    title={sidebarCollapsed ? group.label : undefined}
                                    style={
                                        isActive
                                            ? { backgroundColor: 'var(--store-primary)' }
                                            : undefined
                                    }
                                    className={`relative flex items-center ${
                                        sidebarCollapsed ? 'md:justify-center px-2.5' : 'px-3.5'
                                    } py-2.5 rounded-full text-sm font-semibold transition-all group ${
                                        isActive
                                            ? 'text-white shadow-lg shadow-black/20'
                                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" />
                                    {!sidebarCollapsed && (
                                        <span className="ml-3 truncate">{group.label}</span>
                                    )}
                                </Link>
                            );
                        }

                        const isOpen = !!openGroups[group.id];
                        const isGroupActive = group.matchPrefixes?.some((prefix) =>
                            currentPath.startsWith(prefix)
                        );

                        return (
                            <div
                                key={group.id}
                                className="relative space-y-1"
                                onMouseEnter={() => sidebarCollapsed && setHoveredGroupId(group.id)}
                                onMouseLeave={() => sidebarCollapsed && setHoveredGroupId(null)}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (sidebarCollapsed && group.children?.[0]) {
                                            router.visit(group.children[0].href);
                                        } else {
                                            toggleGroup(group.id);
                                        }
                                    }}
                                    style={
                                        sidebarCollapsed && isGroupActive
                                            ? { backgroundColor: 'var(--store-primary)' }
                                            : undefined
                                    }
                                    className={`w-full flex items-center ${
                                        sidebarCollapsed ? 'md:justify-center px-2.5' : 'justify-between px-3.5'
                                    } py-2.5 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                                        isGroupActive
                                            ? 'bg-white/16 text-white'
                                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                                    }`}
                                >
                                    <span className="flex items-center gap-3 min-w-0">
                                        <div className="relative shrink-0">
                                            <Icon className="w-4 h-4" />
                                            {/* Badge ponto no modo mini-sidebar */}
                                            {sidebarCollapsed &&
                                                group.badge !== undefined &&
                                                group.badge > 0 && (
                                                    <span
                                                        className={`absolute -top-1.5 -right-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-slate-900 ${group.badgeColor}`}
                                                    />
                                                )}
                                        </div>
                                        {!sidebarCollapsed && (
                                            <span className="truncate">{group.label}</span>
                                        )}
                                    </span>

                                    {!sidebarCollapsed && (
                                        <span className="flex items-center gap-1.5 shrink-0">
                                            {group.badge !== undefined && group.badge > 0 && (
                                                <span
                                                    className={`px-1.5 py-0.5 text-[11px] font-extrabold rounded-full leading-none ${group.badgeColor}`}
                                                >
                                                    {group.badge}
                                                </span>
                                            )}
                                            <ChevronDown
                                                className={`w-4 h-4 text-white/50 transition-transform duration-200 ${
                                                    isOpen ? 'rotate-180' : ''
                                                }`}
                                            />
                                        </span>
                                    )}
                                </button>

                                {/* Submenu Expandido (Modo Normal) */}
                                {!sidebarCollapsed && isOpen && group.children && (
                                    <div className="ml-4 pl-3 border-l border-white/15 space-y-1 py-0.5">
                                        {group.children.map((sub) => {
                                            const SubIcon = sub.icon;
                                            const isSubActive = currentPath === sub.href;

                                            return (
                                                <Link
                                                    key={sub.href}
                                                    href={sub.href}
                                                    style={
                                                        isSubActive
                                                            ? { backgroundColor: 'var(--store-primary)' }
                                                            : undefined
                                                    }
                                                    className={`flex items-center gap-2.5 px-3 py-2 rounded-full text-xs transition-all ${
                                                        isSubActive
                                                            ? 'text-white shadow-sm font-semibold'
                                                            : 'text-white/75 font-medium hover:bg-white/10 hover:text-white'
                                                    }`}
                                                >
                                                    {SubIcon && <SubIcon className="w-3.5 h-3.5 shrink-0" />}
                                                    <span className="truncate">{sub.label}</span>
                                                </Link>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Flyout Flutuante (Modo Mini-Sidebar no Desktop) */}
                                {sidebarCollapsed && hoveredGroupId === group.id && group.children && (
                                    <div className="hidden md:block absolute left-full top-0 ml-2 w-56 bg-[#2e1065]/95 backdrop-blur-md border border-white/15 rounded-2xl shadow-2xl p-2 z-50">
                                        <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white/50 border-b border-white/10 mb-1 flex items-center justify-between">
                                            <span>{group.label}</span>
                                            {group.badge !== undefined && group.badge > 0 && (
                                                <span
                                                    className={`px-1.5 py-0.5 text-[10px] rounded-full ${group.badgeColor}`}
                                                >
                                                    {group.badge}
                                                </span>
                                            )}
                                        </div>
                                        <div className="space-y-0.5">
                                            {group.children.map((sub) => {
                                                const SubIcon = sub.icon;
                                                const isSubActive = currentPath === sub.href;
                                                return (
                                                    <Link
                                                        key={sub.href}
                                                        href={sub.href}
                                                        style={
                                                            isSubActive
                                                                ? { backgroundColor: 'var(--store-primary)' }
                                                                : undefined
                                                        }
                                                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                                                            isSubActive
                                                                ? 'text-white font-semibold'
                                                                : 'text-white/80 hover:bg-white/10 hover:text-white'
                                                        }`}
                                                    >
                                                        {SubIcon && <SubIcon className="w-3.5 h-3.5 shrink-0" />}
                                                        <span>{sub.label}</span>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>

                {/* Sidebar Footer */}
                <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
                    {/* Botão Recolher/Expandir (Desktop) */}
                    <button
                        type="button"
                        onClick={toggleSidebarCollapse}
                        title={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                        className="hidden md:flex w-full items-center justify-center gap-2 px-3 py-2 rounded-full bg-white/8 hover:bg-white/14 text-white/75 hover:text-white text-xs font-medium transition-colors cursor-pointer"
                    >
                        {sidebarCollapsed ? (
                            <PanelLeftOpen className="w-4 h-4" />
                        ) : (
                            <>
                                <PanelLeftClose className="w-4 h-4" />
                                <span>Recolher Menu</span>
                            </>
                        )}
                    </button>

                    <button
                        onClick={handleLogout}
                        title={sidebarCollapsed ? 'Sair da Conta' : undefined}
                        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-full bg-white/10 hover:bg-rose-500/90 text-white/90 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <LogOut className="w-4 h-4 shrink-0" />
                        {!sidebarCollapsed && <span>Sair da Conta</span>}
                    </button>
                </div>
            </aside>

            {/* Main Content Wrapper */}
            <div
                className={`flex-1 min-h-dvh flex flex-col min-w-0 transition-all duration-300 pb-16 md:pb-0 ${
                    sidebarCollapsed ? 'md:ml-20' : 'md:ml-68'
                }`}
            >
                {/* Top Header Bar */}
                <header className="app-topbar h-16 px-4 md:px-6 sticky top-0 z-30 flex items-center justify-between gap-4 text-white">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            onClick={() => setMobileOpen(true)}
                            className="md:hidden p-2 rounded-full text-white/90 hover:bg-white/15 transition-colors"
                            aria-label="Abrir menu"
                        >
                            <Menu className="w-5 h-5" />
                        </button>

                        <div className="min-w-0">
                            {/* Breadcrumb contextual */}
                            {activeBreadcrumb.length > 0 && (
                                <div className="hidden sm:flex items-center gap-1 text-[11px] font-medium text-violet-200/75 leading-none mb-1">
                                    <span>{store?.display_name || 'Painel'}</span>
                                    {activeBreadcrumb.map((crumb, idx) => (
                                        <React.Fragment key={idx}>
                                            <ChevronRight className="w-3 h-3 text-violet-300/50" />
                                            <span
                                                className={
                                                    idx === activeBreadcrumb.length - 1
                                                        ? 'text-white font-semibold'
                                                        : ''
                                                }
                                            >
                                                {crumb}
                                            </span>
                                        </React.Fragment>
                                    ))}
                                </div>
                            )}
                            <h2 className="text-base md:text-lg font-bold text-white truncate leading-tight">
                                {title || activeBreadcrumb[activeBreadcrumb.length - 1] || 'Painel'}
                            </h2>
                        </div>
                    </div>

                    {/* Top Right Actions */}
                    <div className="flex items-center gap-2 md:gap-2.5 shrink-0">
                        {showBrasiliaClock && (
                            <div
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/12 border border-white/15 text-white text-xs font-mono tabular-nums"
                                title="Horário oficial de Brasília (America/Sao_Paulo)"
                            >
                                <Clock className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                                <span className="font-semibold">{brasiliaTime}</span>
                            </div>
                        )}

                        {/* Botão Busca Rápida (Mobile / Tablet / Collapsed) */}
                        <button
                            type="button"
                            onClick={() => {
                                setCommandOpen(true);
                                setCommandQuery('');
                                setSelectedCommandIndex(0);
                            }}
                            className="p-2 lg:px-3.5 lg:py-1.5 rounded-full text-white/90 hover:text-white bg-white/12 hover:bg-white/20 border border-white/15 transition-colors flex items-center gap-2 text-xs font-medium cursor-pointer"
                            title="Busca rápida (Ctrl+K)"
                        >
                            <Search className="w-4 h-4" />
                            <span className="hidden lg:inline">Buscar...</span>
                            <kbd className="hidden xl:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-black/25 rounded-full border border-white/15 text-violet-100">
                                Ctrl+K
                            </kbd>
                        </button>

                        {/* Quick Shortcuts com indicação de tecla */}
                        <Link
                            href="/delivery/novo"
                            title="Atalho: F4"
                            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/12 hover:bg-white/20 text-white border border-white/15 transition-colors"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Delivery</span>
                            <kbd className="hidden xl:inline text-[10px] font-mono text-violet-200/80 ml-0.5">
                                F4
                            </kbd>
                        </Link>

                        <Link
                            href="/pdv"
                            title="Atalho: F2"
                            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold bg-white text-violet-900 hover:bg-violet-50 shadow-sm active:scale-[0.98] transition-all"
                        >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>Abrir PDV</span>
                            <kbd className="hidden xl:inline text-[10px] font-mono bg-violet-100 text-violet-700 px-1.5 rounded-full ml-0.5">
                                F2
                            </kbd>
                        </Link>

                        {/* Notification Bell */}
                        <div className="relative" ref={notifRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    setNotificationsOpen((prev) => !prev);
                                    setUserMenuOpen(false);
                                }}
                                className="relative p-2 rounded-full text-white/90 hover:bg-white/15 transition-colors cursor-pointer"
                                aria-label="Notificações"
                            >
                                <Bell className="w-5 h-5" />
                                {totalNotifications > 0 && (
                                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-bold shadow-xs animate-pulse">
                                        {totalNotifications > 99 ? '99+' : totalNotifications}
                                    </span>
                                )}
                            </button>

                            {notificationsOpen && (
                                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden z-50">
                                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
                                        <span className="text-sm font-bold text-slate-800">
                                            Central de Alertas
                                        </span>
                                        {totalNotifications > 0 && (
                                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                                                {totalNotifications} pendente{totalNotifications > 1 ? 's' : ''}
                                            </span>
                                        )}
                                    </div>

                                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                                        {totalNotifications === 0 ? (
                                            <div className="p-6 text-center text-slate-500 text-sm">
                                                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                                                Operação 100% em dia! Nenhum alerta ativo.
                                            </div>
                                        ) : (
                                            <>
                                                {activeDeliveries > 0 && (
                                                    <Link
                                                        href="/delivery"
                                                        onClick={() => setNotificationsOpen(false)}
                                                        className="flex items-start gap-3 p-3.5 hover:bg-amber-50/50 transition-colors"
                                                    >
                                                        <div className="p-2 rounded-xl bg-amber-100 text-amber-600 shrink-0">
                                                            <Truck className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-slate-800">
                                                                {activeDeliveries} pedido{activeDeliveries > 1 ? 's' : ''} em andamento
                                                            </p>
                                                            <p className="text-xs text-slate-500 mt-0.5">
                                                                Clique para acompanhar o despacho
                                                            </p>
                                                        </div>
                                                    </Link>
                                                )}

                                                {lowStock > 0 && (
                                                    <Link
                                                        href="/estoque"
                                                        onClick={() => setNotificationsOpen(false)}
                                                        className="flex items-start gap-3 p-3.5 hover:bg-rose-50/50 transition-colores"
                                                    >
                                                        <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                                                            <AlertTriangle className="w-4 h-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-semibold text-slate-800">
                                                                {lowStock} {lowStock > 1 ? 'itens com estoque crítico' : 'item com estoque crítico'}
                                                            </p>
                                                            <p className="text-xs text-slate-500 mt-0.5">
                                                                Repor para evitar ruptura no PDV
                                                            </p>
                                                        </div>
                                                    </Link>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* User Profile Dropdown */}
                        <div className="relative" ref={userMenuRef}>
                            <button
                                type="button"
                                onClick={() => {
                                    setUserMenuOpen((prev) => !prev);
                                    setNotificationsOpen(false);
                                }}
                                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                            >
                                <div className="w-8 h-8 rounded-full bg-white/20 border border-white/25 text-white flex items-center justify-center text-xs font-bold shadow-xs">
                                    {userInitials}
                                </div>
                                <div className="hidden md:block text-left">
                                    <p className="text-xs font-bold text-white leading-tight max-w-[120px] truncate">
                                        {auth?.user?.name || 'Operador'}
                                    </p>
                                    <p className="text-[10px] text-violet-200/80 leading-tight capitalize">
                                        {auth?.user?.role || 'Operador'}
                                    </p>
                                </div>
                                <ChevronDown className="w-3.5 h-3.5 text-violet-200/80 hidden md:block" />
                            </button>

                            {userMenuOpen && (
                                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-2xl border border-slate-200/90 overflow-hidden z-50">
                                    <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80">
                                        <p className="text-xs font-bold text-slate-800 truncate">
                                            {auth?.user?.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            {auth?.user?.email}
                                        </p>
                                    </div>
                                    <div className="p-1.5 space-y-0.5">
                                        <Link
                                            href="/configuracoes"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                                        >
                                            <Store className="w-4 h-4 text-slate-500" />
                                            Minha Loja
                                        </Link>
                                        <Link
                                            href="/configuracoes/fiscal"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                                        >
                                            <FileText className="w-4 h-4 text-slate-500" />
                                            Configuração Fiscal
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setUserMenuOpen(false);
                                                setCommandOpen(true);
                                            }}
                                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                        >
                                            <span className="flex items-center gap-2.5">
                                                <Command className="w-4 h-4 text-slate-500" />
                                                Atalhos e Busca
                                            </span>
                                            <kbd className="text-[10px] font-mono text-slate-400">Ctrl+K</kbd>
                                        </button>
                                    </div>
                                    <div className="p-1.5 border-t border-slate-100">
                                        <button
                                            type="button"
                                            onClick={handleLogout}
                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                        >
                                            <LogOut className="w-4 h-4" />
                                            Sair da Conta
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* Page Body */}
                <main className="app-main flex-1 p-3 md:p-4 lg:px-5 lg:py-4">
                    <div className="app-page-frame">{children}</div>
                </main>
            </div>

            {/* Mobile Bottom Navigation Bar (Ergonomia para uso com uma mão no celular) */}
            <nav className="md:hidden fixed bottom-0 inset-x-0 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 z-30 flex items-center justify-around px-2 shadow-lg">
                <Link
                    href="/"
                    style={currentPath === '/' ? { color: 'var(--store-primary)' } : undefined}
                    className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl text-[11px] font-semibold ${
                        currentPath === '/' ? '' : 'text-slate-500'
                    }`}
                >
                    <LayoutDashboard className="w-5 h-5" />
                    <span>Início</span>
                </Link>

                <Link
                    href="/delivery"
                    style={currentPath.startsWith('/delivery') ? { color: 'var(--store-primary)' } : undefined}
                    className={`relative flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl text-[11px] font-semibold ${
                        currentPath.startsWith('/delivery') ? '' : 'text-slate-500'
                    }`}
                >
                    <Truck className="w-5 h-5" />
                    <span>Delivery</span>
                    {activeDeliveries > 0 && (
                        <span className="absolute top-0.5 right-2 px-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold">
                            {activeDeliveries}
                        </span>
                    )}
                </Link>

                <Link
                    href="/pdv"
                    style={{ backgroundColor: 'var(--store-primary)' }}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-white text-xs font-bold shadow-md -mt-4 border-4 border-white"
                >
                    <ShoppingCart className="w-4 h-4" />
                    <span>PDV</span>
                </Link>

                <Link
                    href="/estoque"
                    style={currentPath.startsWith('/estoque') ? { color: 'var(--store-primary)' } : undefined}
                    className={`relative flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl text-[11px] font-semibold ${
                        currentPath.startsWith('/estoque') ? '' : 'text-slate-500'
                    }`}
                >
                    <Package className="w-5 h-5" />
                    <span>Produtos</span>
                    {lowStock > 0 && (
                        <span className="absolute top-0.5 right-2 w-2 h-2 rounded-full bg-rose-500" />
                    )}
                </Link>

                <button
                    type="button"
                    onClick={() => setMobileOpen(true)}
                    className="flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-xl text-[11px] font-semibold text-slate-500"
                >
                    <Menu className="w-5 h-5" />
                    <span>Mais</span>
                </button>
            </nav>

            {/* Command Palette Modal (Ctrl+K) */}
            {commandOpen && (
                <div
                    onClick={() => setCommandOpen(false)}
                    className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-start justify-center pt-[12vh] px-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
                    >
                        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-100">
                            <Search className="w-5 h-5 text-slate-400 shrink-0" />
                            <input
                                ref={commandInputRef}
                                type="text"
                                value={commandQuery}
                                onChange={(e) => {
                                    setCommandQuery(e.target.value);
                                    setSelectedCommandIndex(0);
                                }}
                                onKeyDown={handleCommandKeyDown}
                                placeholder="Para onde você quer ir? (ex: caixa, novo produto, fiscal...)"
                                className="w-full text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                            />
                            <button
                                type="button"
                                onClick={() => setCommandOpen(false)}
                                className="px-2 py-1 text-[10px] font-mono bg-slate-100 text-slate-500 rounded-md hover:bg-slate-200"
                            >
                                ESC
                            </button>
                        </div>

                        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                            {filteredCommands.length === 0 ? (
                                <div className="py-10 text-center text-sm text-slate-400">
                                    Nenhuma tela encontrada para "{commandQuery}".
                                </div>
                            ) : (
                                filteredCommands.map((item, idx) => {
                                    const ItemIcon = item.icon;
                                    const isSelected = idx === selectedCommandIndex;
                                    return (
                                        <button
                                            key={item.href}
                                            type="button"
                                            onMouseEnter={() => setSelectedCommandIndex(idx)}
                                            onClick={() => {
                                                setCommandOpen(false);
                                                router.visit(item.href);
                                            }}
                                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-left text-sm transition-colors ${
                                                isSelected
                                                    ? 'bg-slate-900 text-white'
                                                    : 'text-slate-700 hover:bg-slate-100'
                                            }`}
                                        >
                                            <span className="flex items-center gap-3 min-w-0">
                                                <ItemIcon
                                                    className={`w-4 h-4 shrink-0 ${
                                                        isSelected ? 'text-white' : 'text-slate-400'
                                                    }`}
                                                />
                                                <span className="truncate font-medium">{item.label}</span>
                                            </span>
                                            <span className="flex items-center gap-2 shrink-0">
                                                <span
                                                    className={`text-[11px] ${
                                                        isSelected ? 'text-white/60' : 'text-slate-400'
                                                    }`}
                                                >
                                                    {item.group}
                                                </span>
                                                {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-white/70" />}
                                            </span>
                                        </button>
                                    );
                                })
                            )}
                        </div>

                        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                            <span className="flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                                Atalhos: <strong>F2</strong> PDV • <strong>F4</strong> Novo Delivery
                            </span>
                            <span>↑↓ navegar • Enter abrir</span>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal de Novos Pedidos Delivery em Tempo Real */}
            <DeliveryNotificationModal />

            {/* Modal Global de Salvo com Sucesso (3s) */}
            <SuccessSavedModal
                key={successModalKey}
                open={successModalOpen}
                onClose={handleCloseSuccessModal}
            />

            {/* Toast Notification */}
            {toast && (
                <div
                    role="status"
                    className="fixed bottom-20 md:bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl text-white font-semibold text-sm border border-white/15 backdrop-blur-md transition-all"
                    style={{
                        backgroundColor: toast.type === 'success' ? '#059669' : '#dc2626',
                    }}
                >
                    {toast.type === 'success' ? (
                        <CheckCircle2 className="w-5 h-5 shrink-0" />
                    ) : (
                        <AlertCircle className="w-5 h-5 shrink-0" />
                    )}
                    <span className="max-w-xs">{toast.text}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        className="ml-1 p-1 rounded-lg hover:bg-black/15 transition-colors"
                        aria-label="Fechar aviso"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}
        </div>
    );
}