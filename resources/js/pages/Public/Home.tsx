import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    Check,
    FileCheck2,
    MapPin,
    MessageSquareText,
    MonitorSmartphone,
    PackageCheck,
    ShieldCheck,
    Truck,
    Users,
    Clock,
} from 'lucide-react';
import PublicLayout from '../../components/Public/PublicLayout';
import SeoHead from '../../components/Public/SeoHead';
import ScreenPreview from '../../components/Public/ScreenPreview';

const SOFTWARE_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'CoelhoPDV',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    description:
        'Plataforma SaaS multi-loja para gestão de PDV, Controle de Caixa, Estoque com Complementos, Delivery, CRM, Emissão de NFC-e e Atendimento Automático via WhatsApp com IA.',
    url: 'https://coelhopdv.com.br',
    offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'BRL',
    },
};

const FAQ_ITEMS = [
    {
        q: 'O CoelhoPDV funciona para balcão e delivery ao mesmo tempo?',
        a: 'Sim. O caixa presencial (PDV) e o painel de Delivery operam na mesma plataforma, compartilhando o mesmo estoque, catálogo de produtos, grupos de complementos e base de clientes (CRM).',
    },
    {
        q: 'Como funciona o atendimento automático no WhatsApp com IA?',
        a: 'Você conecta o WhatsApp da sua loja via QR Code. O bot lê o cardápio ativo, horários de funcionamento, taxas de entrega por bairro ou distância (km) e registra o pedido diretamente no painel de Delivery, cadastrando o cliente no CRM automaticamente.',
    },
    {
        q: 'Consigo emitir NFC-e diretamente das vendas?',
        a: 'Sim. Após configurar o certificado digital e o CSC da sua loja em Configurações Fiscais, você pode emitir a NFC-e diretamente a partir de qualquer pedido e baixar o DANFE em PDF.',
    },
    {
        q: 'Posso gerenciar mais de uma loja?',
        a: 'Sim. A arquitetura do CoelhoPDV é multi-loja (multi-tenant), garantindo isolamento completo de dados, estoque, caixa e sessão de WhatsApp para cada unidade.',
    },
];

const FAQ_SCHEMA = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
        },
    })),
};

export default function Home() {
    return (
        <PublicLayout>
            <SeoHead
                title="Sistema PDV, Delivery, Estoque, NFC-e e WhatsApp com IA"
                description="CoelhoPDV reúne frente de caixa ágil, controle de caixa com trava de horário, estoque com complementos, delivery com frete por km/bairro, CRM, NFC-e e bot no WhatsApp com IA."
                canonicalPath="/"
                schema={[SOFTWARE_SCHEMA, FAQ_SCHEMA]}
            />

            {/* Hero Section */}
            <section className="relative isolate overflow-hidden border-b border-violet-100 bg-[linear-gradient(115deg,#fff_0%,#f8f5fc_52%,#eee7fb_100%)]">
                <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
                    <div className="grid items-center gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14">
                        <div className="space-y-6">
                            <h1 className="text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
                                Faturamento, pedidos e vendas por canal no mesmo painel.
                            </h1>

                            <p className="max-w-2xl text-lg leading-relaxed text-slate-600">
                                A tela inicial reúne faturamento de hoje, pedidos, deliveries ativos, vendas do PDV, formas de pagamento, produtos mais vendidos e pedidos recentes.
                            </p>

                            <div className="flex flex-wrap items-center gap-4 pt-1">
                                <Link
                                    href="/cadastro"
                                    className="inline-flex items-center gap-2 rounded-xl bg-violet-800 px-6 py-3.5 text-base font-semibold text-white shadow-lg shadow-violet-900/20 transition-all hover:-translate-y-0.5 hover:bg-violet-900"
                                >
                                    Criar conta da minha loja
                                    <ArrowRight className="h-4.5 w-4.5" />
                                </Link>
                                <Link
                                    href="/funcionalidades"
                                    className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white/80 px-6 py-3.5 text-base font-semibold text-slate-800 transition-colors hover:border-violet-300 hover:bg-white"
                                >
                                    Ver todas as telas
                                </Link>
                            </div>

                            <div className="grid grid-cols-2 gap-4 border-t border-violet-100 pt-4 sm:grid-cols-3">
                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                    <Check className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
                                    <span>PDV + Recibo em PDF</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                    <Check className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
                                    <span>Bot WhatsApp com IA</span>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                    <Check className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
                                    <span>Emissão de NFC-e</span>
                                </div>
                            </div>
                        </div>

                        <div className="relative">
                            <div className="relative rounded-[1.8rem] border border-white/80 bg-white/70 p-3 shadow-[0_36px_100px_-48px_rgba(47,25,82,0.55)] backdrop-blur-sm sm:p-4">
                                <div className="mb-3 flex items-center justify-between px-1 sm:px-2">
                                    <span className="text-[10px] font-semibold tracking-wide text-violet-800 sm:text-xs">DASHBOARD / INÍCIO</span>
                                    <span className="text-[10px] font-medium text-slate-500 sm:text-xs">COELHOPDV</span>
                                </div>
                                <ScreenPreview
                                    src="/images/fotos_sistema/tela_dashboard.png"
                                    alt="Dashboard do CoelhoPDV com faturamento, pedidos, delivery ativo, faturamento do PDV, indicador de estoque baixo, gráficos, itens mais vendidos e pedidos recentes"
                                    priority
                                    className="[&_figure]:m-0"
                                />
                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600 sm:px-2">
                                    <span className="font-semibold text-slate-800">Faturamento, pedidos e produtos mais vendidos.</span>
                                    <span>Canais / pagamentos / pedidos recentes</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Core Modules Grid */}
            <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
                <div className="max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-widest text-violet-700">Telas e recursos</p>
                    <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                        PDV, delivery, atendimento e emissão fiscal
                    </h2>
                    <p className="mt-3 text-base text-slate-600">
                        Escolha um módulo para ver seus fluxos, telas e configurações.
                    </p>
                </div>

                <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {[
                        {
                            icon: MonitorSmartphone,
                            title: 'PDV & Controle de Caixa',
                            desc: 'Venda presencial com complementos, múltiplas formas de pagamento (PIX, Dinheiro com troco, Crédito, Débito), sangria, suprimento e trava por horário de funcionamento.',
                            href: '/funcionalidades/pdv-e-caixa',
                        },
                        {
                            icon: Truck,
                            title: 'Delivery & Área de Entrega',
                            desc: 'Painel por status, notificação sonora global em qualquer tela, aprovação/recusa em 1 clique, taxa fixa por bairro ou cálculo por km com raio máximo.',
                            href: '/funcionalidades/delivery-e-frete',
                        },
                        {
                            icon: MessageSquareText,
                            title: 'WhatsApp com Bot de IA',
                            desc: 'Conexão via QR Code com sessão isolada. O bot consulta frete, respeita horário de funcionamento, evita pedidos duplicados e cria o pedido direto no Delivery.',
                            href: '/funcionalidades/whatsapp-ia',
                        },
                        {
                            icon: PackageCheck,
                            title: 'Estoque & Complementos',
                            desc: 'Controle de estoque com ajuste manual, categorias, grupos de complementos obrigatórios ou opcionais (mínimo/máximo) e melhoria de descrições com IA.',
                            href: '/funcionalidades/estoque-e-crm',
                        },
                        {
                            icon: Users,
                            title: 'CRM com Múltiplos Endereços',
                            desc: 'Histórico completo de compras por cliente, CPF/telefone e múltiplos endereços cadastrados com definição de endereço principal.',
                            href: '/funcionalidades/estoque-e-crm',
                        },
                        {
                            icon: FileCheck2,
                            title: 'Emissão Fiscal (NFC-e)',
                            desc: 'Configuração de certificado digital, CSC, série e numeração. Emissão de NFC-e diretamente do pedido e download do DANFE em PDF.',
                            href: '/funcionalidades/emissao-nfce',
                        },
                    ].map((mod) => {
                        const Icon = mod.icon;
                        return (
                            <Link
                                key={mod.title}
                                href={mod.href}
                                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-violet-300 hover:shadow-lg hover:shadow-violet-900/5"
                            >
                                <div>
                                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-700 group-hover:bg-violet-700 group-hover:text-white transition-colors">
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <h3 className="mt-5 text-lg font-bold text-slate-950">{mod.title}</h3>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{mod.desc}</p>
                                </div>
                                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700">
                                    Ver {mod.title}
                                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </section>

            <section className="overflow-hidden border-y border-violet-100 bg-[#f1edf8] py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="grid items-end gap-6 lg:grid-cols-[0.8fr_1.2fr]">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Delivery / Salão / Cozinha</p>
                            <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                                Pedidos por status, mesas por ocupação, comandas por preparo.
                            </h2>
                        </div>
                        <p className="max-w-2xl text-base leading-relaxed text-slate-600 lg:justify-self-end">
                            O painel de delivery separa pedidos por status. No salão, a equipe consulta mesas e comandas. Na cozinha, os itens ficam agrupados por preparo.
                        </p>
                    </div>
                    <div className="mt-10 grid items-start gap-5 md:grid-cols-2">
                        <ScreenPreview
                            src="/images/fotos_sistema/tela_pedidos_delivery.png"
                            alt="Painel de pedidos de delivery do CoelhoPDV organizados por etapas de atendimento"
                            title="Pedidos de delivery"
                            caption="Aguardando aprovação, em preparo, pronto para entrega e saiu para entrega."
                        />
                        <ScreenPreview
                            src="/images/fotos_sistema/tela_comanda_mesas.png"
                            alt="Tela de mesas e comandas do CoelhoPDV com o salão organizado por mesas"
                            title="Mesas e comandas"
                            caption="Total de mesas, mesas livres, consumo em aberto e botão Abrir Comanda."
                        />
                        <ScreenPreview
                            src="/images/fotos_sistema/tela_cozinha_kds.png"
                            alt="Painel KDS do CoelhoPDV exibindo pedidos em preparação na cozinha"
                            title="Cozinha / KDS"
                            caption="Comandas aguardando preparo, em preparo e prontas para entrega."
                        />
                    </div>
                    <div className="mt-10 grid items-center gap-8 rounded-2xl border border-violet-200 bg-white p-5 shadow-sm sm:p-8 lg:grid-cols-[0.72fr_1.28fr]">
                        <div>
                            <p className="border-l-2 border-violet-700 pl-3 text-xs font-bold uppercase tracking-[0.16em] text-violet-800">Cardápio digital</p>
                            <h3 className="mt-4 text-2xl font-bold tracking-tight text-slate-950">Lanches e bebidas no computador e no celular.</h3>
                            <p className="mt-3 text-sm leading-relaxed text-slate-600">A captura do computador mostra a busca do cardápio, as categorias Lanches e Bebidas e os produtos com foto, descrição e preço. No celular, os mesmos itens aparecem em uma coluna própria para a tela menor.</p>
                            <Link href="/funcionalidades/whatsapp-ia" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-800 hover:text-violet-950">
                                Ver cardápio e pedidos pelo WhatsApp <ArrowRight className="h-4 w-4" />
                            </Link>
                        </div>
                        <div className="grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_10rem] lg:grid-cols-[minmax(0,1fr)_12rem]">
                            <figure className="min-w-0">
                                <img
                                    src="/images/fotos_sistema/tela_cardapio_digital_computador.png"
                                    alt="Cardápio digital CoelhoPDV no computador: busca, categorias Lanches e Bebidas e cartões de Coxinha de Frango, Enroladinho de Salsicha, Esfirra de Carne, Pastel de Frango e bebidas com fotos e preços"
                                    loading="lazy"
                                    className="block h-auto w-full rounded-xl border border-slate-200 shadow-md"
                                />
                                <figcaption className="mt-2 text-xs font-semibold text-slate-700">Computador: categorias, busca, fotos e preços</figcaption>
                            </figure>
                            <figure className="mx-auto w-full max-w-[10rem] lg:max-w-[12rem]">
                                <img
                                    src="/images/fotos_sistema/tela_cardapio_digital_celular.png"
                                    alt="Cardápio digital CoelhoPDV no celular com categorias Lanches e Bebidas, busca e cartões de produtos"
                                    loading="lazy"
                                    className="block h-auto w-full rounded-xl border border-slate-200 shadow-md"
                                />
                                <figcaption className="mt-2 text-xs font-semibold text-slate-700">Celular: produtos em coluna</figcaption>
                            </figure>
                        </div>
                    </div>
                </div>
            </section>

            {/* Segments Strip */}
            <section className="border-y border-slate-200 bg-white py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Soluções por segmento</p>
                            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
                                PDV para atendimento presencial e painel para entregas
                            </h2>
                        </div>
                        <Link href="/segmentos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900">
                            Ver todos os segmentos <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>

                    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {[
                            {
                                title: 'Restaurantes & Lanchonetes',
                                desc: 'Complementos obrigatórios, adicionais pagos e agilidade no balcão.',
                                href: '/segmentos/restaurantes-e-lanchonetes',
                            },
                            {
                                title: 'Pizzarias & Delivery',
                                desc: 'Bot no WhatsApp que calcula frete por bairro ou km e fecha o pedido.',
                                href: '/segmentos/pizzarias-e-delivery',
                            },
                            {
                                title: 'Mercados & Mercearias',
                                desc: 'Controle de estoque, leitura rápida no PDV e emissão de NFC-e.',
                                href: '/segmentos/mercados-e-mercearias',
                            },
                            {
                                title: 'Lojas & Varejo',
                                desc: 'CRM com histórico de clientes, recibos em PDF e gestão multi-loja.',
                                href: '/segmentos/lojas-e-varejo',
                            },
                        ].map((seg) => (
                            <Link
                                key={seg.href}
                                href={seg.href}
                                className="rounded-2xl border border-slate-200 bg-[#FAF9F7] p-6 hover:border-emerald-400 hover:bg-white transition-all"
                            >
                                <h3 className="text-base font-bold text-slate-950">{seg.title}</h3>
                                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{seg.desc}</p>
                            </Link>
                        ))}
                    </div>
                </div>
            </section>

            {/* Operational Guarantees */}
            <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
                <div className="grid gap-8 lg:grid-cols-3">
                    <div className="flex gap-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                            <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-950">Isolamento Multi-Loja</h3>
                            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                                Cada loja possui seu próprio estoque, caixa, identidade visual, horários e sessão exclusiva de WhatsApp.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                            <Clock className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-950">Trava de Horário Inteligente</h3>
                            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                                Configure horários de funcionamento por dia da semana e bloqueie abertura de caixa fora do expediente.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                            <MapPin className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-950">Frete por Bairro ou Distância</h3>
                            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                                Defina taxas fixas por bairro ou cálculo automático por km com raio máximo de entrega.
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* FAQ */}
            <section className="border-t border-slate-200 bg-white py-20">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                    <h2 className="text-center text-3xl font-bold tracking-tight text-slate-950">
                        Perguntas frequentes sobre o CoelhoPDV
                    </h2>
                    <div className="mt-10 space-y-4">
                        {FAQ_ITEMS.map((item) => (
                            <div key={item.q} className="rounded-2xl border border-slate-200 bg-[#FAF9F7] p-6">
                                <h3 className="text-base font-bold text-slate-950">{item.q}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Final CTA */}
            <section className="border-t border-violet-100 bg-[#f7f5fb] py-6 text-slate-900">
                <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
                    <div>
                        <h2 className="text-base font-bold">Planos e cadastro</h2>
                        <p className="mt-1 text-sm text-slate-600">
                            Compare os planos ou crie o acesso da sua loja.
                        </p>
                    </div>
                    <div className="flex w-full flex-row flex-nowrap gap-2 sm:w-auto">
                        <Link
                            href="/cadastro"
                            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-violet-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-900 sm:flex-none"
                        >
                            Criar conta grátis
                            <ArrowRight className="h-4 w-4 shrink-0" />
                        </Link>
                        <Link
                            href="/planos"
                            className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-violet-200 bg-white px-4 py-2.5 text-sm font-semibold text-violet-900 transition-colors hover:bg-violet-50 sm:flex-none"
                        >
                            Ver planos
                        </Link>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
