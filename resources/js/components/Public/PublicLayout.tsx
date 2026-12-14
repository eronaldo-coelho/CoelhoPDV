import { Link, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    Menu,
    X,
    ArrowRight,
    MonitorSmartphone,
    Truck,
    MessageSquareText,
    PackageCheck,
    FileCheck2,
    Utensils,
    Pizza,
    ShoppingBasket,
    Store,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

interface PublicLayoutProps {
    children: ReactNode;
}

const FEATURE_LINKS = [
    {
        title: 'PDV & Controle de Caixa',
        desc: 'Frente de caixa ágil, sangria, suprimento e trava de horário.',
        href: '/funcionalidades/pdv-e-caixa',
        icon: MonitorSmartphone,
    },
    {
        title: 'Delivery & Área de Entrega',
        desc: 'Frete por km ou bairro, alerta sonoro e aprovação em 1 clique.',
        href: '/funcionalidades/delivery-e-frete',
        icon: Truck,
    },
    {
        title: 'WhatsApp com Bot IA',
        desc: 'Atendimento automático, consulta de frete e pedido direto no painel.',
        href: '/funcionalidades/whatsapp-ia',
        icon: MessageSquareText,
    },
    {
        title: 'Estoque, Complementos & CRM',
        desc: 'Adicionais obrigatórios/opcionais e histórico completo de clientes.',
        href: '/funcionalidades/estoque-e-crm',
        icon: PackageCheck,
    },
    {
        title: 'Emissão Fiscal NFC-e',
        desc: 'Emissão integrada ao pedido com DANFE em PDF na hora.',
        href: '/funcionalidades/emissao-nfce',
        icon: FileCheck2,
    },
];

const SEGMENT_LINKS = [
    {
        title: 'Restaurantes & Lanchonetes',
        desc: 'Balcão rápido, complementos e pedidos sem fila.',
        href: '/segmentos/restaurantes-e-lanchonetes',
        icon: Utensils,
    },
    {
        title: 'Pizzarias & Delivery',
        desc: 'Taxa por bairro/km e bot no WhatsApp que fecha o pedido.',
        href: '/segmentos/pizzarias-e-delivery',
        icon: Pizza,
    },
    {
        title: 'Mercados & Mercearias',
        desc: 'Controle de estoque preciso, NFC-e e caixa conferido.',
        href: '/segmentos/mercados-e-mercearias',
        icon: ShoppingBasket,
    },
    {
        title: 'Lojas & Varejo',
        desc: 'CRM com múltiplos endereços e gestão multi-loja.',
        href: '/segmentos/lojas-e-varejo',
        icon: Store,
    },
];

export default function PublicLayout({ children }: PublicLayoutProps) {
    const { url } = usePage();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [openDropdown, setOpenDropdown] = useState<'features' | 'segments' | null>(null);

    const isActive = (path: string) => (path === '/' ? url === '/' : url.startsWith(path));

    return (
        <div className="min-h-screen flex flex-col bg-[#f7f5fb] text-slate-900 font-sans">
            {/* Top Navigation */}
            <header className="sticky top-0 z-50 border-b border-violet-100/80 bg-white/90 shadow-[0_8px_30px_-28px_rgba(47,25,82,0.5)] backdrop-blur-xl">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    {/* Brand */}
                    <Link href="/" className="flex items-center gap-2.5 group">
                        <img
                            src="/images/coelhopdv.png"
                            alt="CoelhoPDV"
                            className="h-10 w-10 object-contain transition-transform duration-300 group-hover:rotate-[-5deg] group-hover:scale-105"
                        />
                        <div className="flex flex-col">
                            <span className="text-lg font-bold tracking-tight text-slate-950 leading-none">
                                Coelho<span className="text-violet-700">PDV</span>
                            </span>
                        </div>
                    </Link>

                    {/* Desktop Nav */}
                    <nav className="hidden lg:flex items-center gap-1" onMouseLeave={() => setOpenDropdown(null)}>
                        <Link
                            href="/"
                            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                                isActive('/') ? 'text-violet-700 bg-violet-50' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/70'
                            }`}
                        >
                            Início
                        </Link>

                        <Link
                            href="/quem-somos"
                            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                                isActive('/quem-somos')
                                    ? 'text-violet-700 bg-violet-50'
                                    : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/70'
                            }`}
                        >
                            Quem Somos
                        </Link>

                        {/* Funcionalidades Dropdown */}
                        <div className="relative" onMouseEnter={() => setOpenDropdown('features')} onFocus={() => setOpenDropdown('features')}>
                            <Link
                                href="/funcionalidades"
                                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                                    isActive('/funcionalidades')
                                        ? 'text-violet-700 bg-violet-50'
                                        : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/70'
                                }`}
                            >
                                Funcionalidades
                                <ChevronDown className="h-4 w-4 opacity-60" />
                            </Link>

                            {openDropdown === 'features' && (
                                <div className="absolute left-0 top-full pt-2 w-[440px]">
                                    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/5">
                                        <div className="grid gap-1">
                                            {FEATURE_LINKS.map((item) => {
                                                const Icon = item.icon;
                                                return (
                                                    <Link
                                                        key={item.href}
                                                        href={item.href}
                                                        onClick={() => setOpenDropdown(null)}
                                                        className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-slate-50 transition-colors"
                                                    >
                                                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                                                            <Icon className="h-4.5 w-4.5" />
                                                        </div>
                                                        <div>
                                                            <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                                                            <div className="text-xs text-slate-500 leading-relaxed">{item.desc}</div>
                                                        </div>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                        <div className="mt-2 border-t border-slate-100 pt-2">
                                            <Link
                                                href="/funcionalidades"
                                                onClick={() => setOpenDropdown(null)}
                                                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                                            >
                                                Ver todas as funcionalidades
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Segmentos Dropdown */}
                        <div className="relative" onMouseEnter={() => setOpenDropdown('segments')} onFocus={() => setOpenDropdown('segments')}>
                            <Link
                                href="/segmentos"
                                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                                    isActive('/segmentos')
                                        ? 'text-violet-700 bg-violet-50'
                                        : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/70'
                                }`}
                            >
                                Segmentos
                                <ChevronDown className="h-4 w-4 opacity-60" />
                            </Link>

                            {openDropdown === 'segments' && (
                                <div className="absolute left-0 top-full pt-2 w-[400px]">
                                    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/5">
                                        <div className="grid gap-1">
                                            {SEGMENT_LINKS.map((item) => {
                                                const Icon = item.icon;
                                                return (
                                                    <Link
                                                        key={item.href}
                                                        href={item.href}
                                                        onClick={() => setOpenDropdown(null)}
                                                        className="flex items-start gap-3 rounded-xl p-2.5 hover:bg-slate-50 transition-colors"
                                                    >
                                                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                                                            <Icon className="h-4.5 w-4.5" />
                                                        </div>
                                                        <div>
                                                            <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                                                            <div className="text-xs text-slate-500 leading-relaxed">{item.desc}</div>
                                                        </div>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                        <div className="mt-2 border-t border-slate-100 pt-2">
                                            <Link
                                                href="/segmentos"
                                                onClick={() => setOpenDropdown(null)}
                                                className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50"
                                            >
                                                Explorar todos os segmentos
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <Link
                            href="/planos"
                            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                                isActive('/planos') ? 'text-violet-700 bg-violet-50' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/70'
                            }`}
                        >
                            Planos
                        </Link>

                        <Link
                            href="/contato"
                            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                                isActive('/contato') ? 'text-violet-700 bg-violet-50' : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100/70'
                            }`}
                        >
                            Contato
                        </Link>
                    </nav>

                    {/* Desktop CTAs */}
                    <div className="hidden lg:flex items-center gap-3">
                        <Link
                            href="/login"
                            className="px-4 py-2 text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors"
                        >
                            Entrar
                        </Link>
                        <Link
                            href="/cadastro"
                            className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 transition-colors"
                        >
                            Criar conta grátis
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>

                    {/* Mobile menu button */}
                    <button
                        type="button"
                        onClick={() => setMobileOpen(!mobileOpen)}
                        className="lg:hidden rounded-xl p-2 text-violet-950 transition-colors hover:bg-violet-50"
                        aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
                        aria-expanded={mobileOpen}
                        aria-controls="public-mobile-menu"
                    >
                        {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
                    </button>
                </div>

                {/* Mobile Drawer */}
                {mobileOpen && (
                    <div id="public-mobile-menu" className="lg:hidden border-t border-violet-100 bg-white px-4 py-5 space-y-4 shadow-xl shadow-violet-950/5">
                        <div className="space-y-1">
                            <Link href="/" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-base font-medium text-slate-800 hover:bg-slate-50">
                                Início
                            </Link>
                            <Link href="/quem-somos" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-base font-medium text-slate-800 hover:bg-slate-50">
                                Quem Somos
                            </Link>
                            <Link href="/funcionalidades" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-base font-medium text-slate-800 hover:bg-slate-50">
                                Funcionalidades
                            </Link>
                            <div className="grid grid-cols-2 gap-1 pl-3">
                                {FEATURE_LINKS.map((item) => (
                                    <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-xs font-medium leading-snug text-slate-600 hover:bg-violet-50 hover:text-violet-800">
                                        {item.title}
                                    </Link>
                                ))}
                            </div>
                            <Link href="/segmentos" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-base font-medium text-slate-800 hover:bg-slate-50">
                                Segmentos
                            </Link>
                            <div className="grid grid-cols-2 gap-1 pl-3">
                                {SEGMENT_LINKS.map((item) => (
                                    <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 text-xs font-medium leading-snug text-slate-600 hover:bg-violet-50 hover:text-violet-800">
                                        {item.title}
                                    </Link>
                                ))}
                            </div>
                            <Link href="/planos" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-base font-medium text-slate-800 hover:bg-slate-50">
                                Planos
                            </Link>
                            <Link href="/contato" onClick={() => setMobileOpen(false)} className="block rounded-lg px-3 py-2 text-base font-medium text-slate-800 hover:bg-slate-50">
                                Contato
                            </Link>
                        </div>
                        <div className="border-t border-slate-200 pt-4 flex flex-col gap-2.5">
                            <Link
                                href="/login"
                                onClick={() => setMobileOpen(false)}
                                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-semibold text-slate-800"
                            >
                                Entrar na minha loja
                            </Link>
                            <Link
                                href="/cadastro"
                                onClick={() => setMobileOpen(false)}
                                className="w-full rounded-xl bg-violet-700 px-4 py-2.5 text-center text-sm font-semibold text-white"
                            >
                                Criar conta grátis
                            </Link>
                        </div>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main className="flex-1">{children}</main>

            {/* Footer */}
            <footer className="border-t border-violet-900/30 bg-[#1d1233] text-slate-300">
                <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                    <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-5">
                        <div className="lg:col-span-2 space-y-4">
                            <Link href="/" className="inline-flex items-center gap-2.5">
                                <img
                                    src="/images/coelhopdv.png"
                                    alt="CoelhoPDV"
                                    className="h-9 w-9 rounded-xl object-contain bg-white p-0.5"
                                />
                                <span className="text-lg font-bold text-white">
                                    Coelho<span className="text-violet-400">PDV</span>
                                </span>
                            </Link>
                            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
                                Plataforma completa para operações de varejo e alimentação: Frente de Caixa (PDV), Controle de Caixa, Estoque com Complementos, Delivery, CRM, Emissão de NFC-e e Atendimento Automático no WhatsApp com IA.
                            </p>
                        </div>

                        <div>
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Funcionalidades</h3>
                            <ul className="mt-4 space-y-2.5 text-sm">
                                <li><Link href="/funcionalidades/pdv-e-caixa" className="hover:text-white transition-colors">PDV &amp; Controle de Caixa</Link></li>
                                <li><Link href="/funcionalidades/delivery-e-frete" className="hover:text-white transition-colors">Delivery &amp; Área de Entrega</Link></li>
                                <li><Link href="/funcionalidades/whatsapp-ia" className="hover:text-white transition-colors">WhatsApp Bot com IA</Link></li>
                                <li><Link href="/funcionalidades/estoque-e-crm" className="hover:text-white transition-colors">Estoque &amp; CRM</Link></li>
                                <li><Link href="/funcionalidades/emissao-nfce" className="hover:text-white transition-colors">Emissão Fiscal NFC-e</Link></li>
                            </ul>
                        </div>

                        <div>
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Segmentos</h3>
                            <ul className="mt-4 space-y-2.5 text-sm">
                                <li><Link href="/segmentos/restaurantes-e-lanchonetes" className="hover:text-white transition-colors">Restaurantes &amp; Lanchonetes</Link></li>
                                <li><Link href="/segmentos/pizzarias-e-delivery" className="hover:text-white transition-colors">Pizzarias &amp; Delivery</Link></li>
                                <li><Link href="/segmentos/mercados-e-mercearias" className="hover:text-white transition-colors">Mercados &amp; Mercearias</Link></li>
                                <li><Link href="/segmentos/lojas-e-varejo" className="hover:text-white transition-colors">Lojas &amp; Varejo</Link></li>
                            </ul>
                        </div>

                        <div>
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Institucional</h3>
                            <ul className="mt-4 space-y-2.5 text-sm">
                                <li><Link href="/quem-somos" className="hover:text-white transition-colors">Quem Somos</Link></li>
                                <li><Link href="/planos" className="hover:text-white transition-colors">Planos e Preços</Link></li>
                                <li><Link href="/contato" className="hover:text-white transition-colors">Fale Conosco</Link></li>
                                <li><Link href="/termos-de-uso" className="hover:text-white transition-colors">Termos de Uso</Link></li>
                                <li><Link href="/privacidade" className="hover:text-white transition-colors">Privacidade (LGPD)</Link></li>
                            </ul>
                        </div>
                    </div>

                    <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-8 text-xs text-slate-500 sm:flex-row">
                        <p>&copy; {new Date().getFullYear()} CoelhoPDV. Todos os direitos reservados.</p>
                        <div className="flex items-center gap-6">
                            <Link href="/login" className="hover:text-slate-300 transition-colors">Acessar Sistema</Link>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
