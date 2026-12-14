import { Link } from '@inertiajs/react';
import { Check, ArrowRight } from 'lucide-react';
import PublicLayout from '../../components/Public/PublicLayout';
import SeoHead from '../../components/Public/SeoHead';

const PLANS = [
    {
        name: 'Essencial',
        badge: 'Para começar',
        price: 'R$ 79',
        period: '/mês',
        desc: 'Ideal para comércios e lanchonetes que precisam organizar o caixa, estoque e vendas no balcão.',
        features: [
            'PDV (Frente de Caixa) completo',
            'Controle de Caixa (abertura, sangria, suprimento)',
            'Gestão de Estoque e Categorias',
            'Grupos de Complementos e Adicionais',
            'CRM de Clientes com histórico',
            'Recibo de venda em PDF',
        ],
        cta: 'Começar no Essencial',
        highlighted: false,
    },
    {
        name: 'Profissional',
        badge: 'Mais escolhido',
        price: 'R$ 149',
        period: '/mês',
        desc: 'Para operações que vendem no balcão e no delivery com atendimento automático no WhatsApp.',
        features: [
            'Tudo do plano Essencial',
            'Painel de Delivery com alerta sonoro',
            'Área de entrega por km ou bairro',
            'WhatsApp conectado via QR Code',
            'Bot de Atendimento com IA (Groq)',
            'Emissão de NFC-e e DANFE em PDF',
            'Gestão de mesas e comandas',
            'Painel de cozinha (KDS)',
        ],
        cta: 'Testar Profissional',
        highlighted: true,
    },
    {
        name: 'Enterprise',
        badge: 'Redes e franquias',
        price: 'Sob consulta',
        period: '',
        desc: 'Para grupos com múltiplas unidades que precisam de isolamento por loja e suporte dedicado.',
        features: [
            'Múltiplas lojas com dados isolados',
            'Sessão de WhatsApp independente por unidade',
            'Configuração fiscal individual por CNPJ',
            'Personalização de marca por loja',
            'Implantação assistida e suporte prioritário',
        ],
        cta: 'Falar com consultor',
        highlighted: false,
    },
];

export default function Plans() {
    return (
        <PublicLayout>
            <SeoHead
                title="Planos e Preços"
                description="Conheça os planos do CoelhoPDV para PDV, Delivery, WhatsApp Bot com IA e Emissão de NFC-e. Sem taxas escondidas."
                canonicalPath="/planos"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Planos', url: '/planos' },
                ]}
            />

            <section className="overflow-hidden border-b border-violet-100 bg-[linear-gradient(115deg,#fff,#f2edf9)] py-14 sm:py-18">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Planos CoelhoPDV</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            Planos para PDV, delivery e gestão de loja
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Compare os módulos incluídos em cada opção: frente de caixa, delivery, WhatsApp, NFC-e, mesas e cozinha.
                        </p>
                        <div className="mt-6 border-l-2 border-violet-700 pl-3 text-sm text-slate-600">
                            Os cartões abaixo detalham preço e recursos de cada plano.
                        </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        {[
                            {
                                src: '/images/fotos_sistema/tela_pdv.png',
                                alt: 'Frente de caixa CoelhoPDV com produtos, quantidades e formas de pagamento',
                                title: 'Balcão',
                                caption: 'Produtos e pagamentos no PDV.',
                            },
                            {
                                src: '/images/fotos_sistema/tela_pedidos_delivery.png',
                                alt: 'Painel de delivery CoelhoPDV com pedidos separados por status',
                                title: 'Delivery',
                                caption: 'Pedidos por etapa de entrega.',
                            },
                            {
                                src: '/images/fotos_sistema/tela_cozinha_kds.png',
                                alt: 'Painel de cozinha CoelhoPDV com pedidos aguardando preparo, em preparo e prontos',
                                title: 'Cozinha',
                                caption: 'Comandas organizadas para preparo.',
                            },
                        ].map((screen) => (
                            <figure key={screen.title} className="overflow-hidden rounded-2xl border border-violet-100 bg-white p-2 shadow-sm">
                                <img src={screen.src} alt={screen.alt} loading="lazy" className="aspect-video w-full rounded-xl bg-[#f4f1f8] object-contain object-top" />
                                <figcaption className="px-2 pb-2 pt-3">
                                    <span className="block text-sm font-bold text-slate-950">{screen.title}</span>
                                    <span className="mt-1 block text-xs leading-relaxed text-slate-500">{screen.caption}</span>
                                </figcaption>
                            </figure>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
                <div className="grid gap-8 lg:grid-cols-3">
                    {PLANS.map((plan) => (
                        <div
                            key={plan.name}
                            className={`flex flex-col justify-between rounded-2xl border p-8 ${
                                plan.highlighted
                                    ? 'border-violet-600 bg-white shadow-xl shadow-violet-900/10 ring-1 ring-violet-600'
                                    : 'border-slate-200 bg-white'
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xl font-bold text-slate-950">{plan.name}</h2>
                                    <span
                                        className={`rounded-md px-3 py-1 text-xs font-semibold ${
                                            plan.highlighted ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-700'
                                        }`}
                                    >
                                        {plan.badge}
                                    </span>
                                </div>

                                <div className="mt-6 flex items-baseline gap-1">
                                    <span className="text-4xl font-extrabold text-slate-950">{plan.price}</span>
                                    {plan.period && <span className="text-sm text-slate-500">{plan.period}</span>}
                                </div>

                                <p className="mt-3 text-sm leading-relaxed text-slate-600">{plan.desc}</p>

                                <ul className="mt-8 space-y-3 border-t border-slate-100 pt-6">
                                    {plan.features.map((feat) => (
                                        <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                            <span>{feat}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="mt-8 pt-4">
                                <Link
                                    href={plan.name === 'Multi-Loja' ? '/contato' : '/cadastro'}
                                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors ${
                                        plan.highlighted
                                            ? 'bg-violet-700 text-white hover:bg-violet-800'
                                            : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                                    }`}
                                >
                                    {plan.cta}
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </PublicLayout>
    );
}
