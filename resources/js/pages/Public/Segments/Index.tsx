import { Link } from '@inertiajs/react';
import { ArrowRight, Pizza, ShoppingBasket, Store, Utensils } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

const SEGMENTS = [
    {
        icon: Utensils,
        title: 'Restaurantes & Lanchonetes',
        desc: 'Agilidade no balcão, grupos de complementos (ponto da carne, adicionais, combos) e emissão de recibo/NFC-e na hora.',
        href: '/segmentos/restaurantes-e-lanchonetes',
        image: '/images/fotos_sistema/tela_comanda_mesas.png',
        imageAlt: 'Tela do salão do CoelhoPDV com mesas livres, lugares disponíveis, consumo em aberto e botão para abrir comanda',
        imageTitle: 'Salão: mesas e comandas',
        imageCaption: 'Veja mesas livres e inicie uma comanda diretamente pelo salão.',
    },
    {
        icon: Pizza,
        title: 'Pizzarias & Operações de Delivery',
        desc: 'Bot no WhatsApp com IA que calcula frete por bairro ou km, respeita o horário da loja e envia o pedido para aprovação com alerta sonoro.',
        href: '/segmentos/pizzarias-e-delivery',
        image: '/images/fotos_sistema/tela_pedidos_delivery.png',
        imageAlt: 'Painel de delivery CoelhoPDV com pedidos divididos entre preparo, pronto para entrega e saiu para entrega',
        imageTitle: 'Delivery por status',
        imageCaption: 'A equipe acompanha o pedido desde o preparo até a saída para entrega.',
    },
    {
        icon: ShoppingBasket,
        title: 'Mercados, Mercearias & Hortifrútis',
        desc: 'Controle de estoque com ajuste rápido, múltiplas formas de pagamento no caixa e emissão de NFC-e integrada.',
        href: '/segmentos/mercados-e-mercearias',
        image: '/images/fotos_sistema/tela_pdv.png',
        imageAlt: 'Frente de caixa do CoelhoPDV com catálogo de produtos, quantidade disponível, total e pagamentos',
        imageTitle: 'Venda no caixa',
        imageCaption: 'Produtos e quantidades disponíveis aparecem ao lado do fluxo de pagamento.',
    },
    {
        icon: Store,
        title: 'Lojas de Varejo, Adegas & Conveniências',
        desc: 'CRM com histórico de compras e múltiplos endereços, além de gestão multi-loja com marca personalizada.',
        href: '/segmentos/lojas-e-varejo',
        image: '/images/fotos_sistema/tela_pdv.png',
        imageAlt: 'Frente de caixa do CoelhoPDV com seletor de cliente opcional e opções de pagamento',
        imageTitle: 'Atendimento e pagamento',
        imageCaption: 'Seleção de cliente e formas de pagamento ficam no mesmo fluxo de venda.',
    },
];

export default function SegmentsIndex() {
    return (
        <PublicLayout>
            <SeoHead
                title="Segmentos Atendidos"
                description="Veja como o CoelhoPDV atende restaurantes, lanchonetes, pizzarias, delivery, mercados, mercearias e lojas de varejo."
                canonicalPath="/segmentos"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Segmentos', url: '/segmentos' },
                ]}
            />

            <section className="border-b border-emerald-100 bg-[linear-gradient(115deg,#fff,#f2f8f5)] py-16 sm:py-20">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                    <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Segmentos</p>
                    <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                        Restaurantes, pizzarias, mercados e lojas
                    </h1>
                    <p className="mt-4 text-lg text-slate-600">
                        Consulte como PDV, mesas, cozinha, delivery e cadastro de clientes atendem cada tipo de estabelecimento.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
                <div className="grid gap-6 md:grid-cols-2">
                    {SEGMENTS.map((seg) => {
                        const Icon = seg.icon;
                        return (
                            <Link
                                key={seg.href}
                                href={seg.href}
                                className="group overflow-hidden rounded-[1.4rem] border border-emerald-100 bg-white transition-all hover:-translate-y-1 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-950/5"
                            >
                                <div className="border-b border-emerald-50 bg-[#f5f8f5] p-4">
                                    <ScreenPreview
                                        src={seg.image}
                                        alt={seg.imageAlt}
                                        title={seg.imageTitle}
                                        caption={seg.imageCaption}
                                    />
                                </div>
                                <div className="flex h-full flex-col justify-between p-6 sm:p-7">
                                    <div>
                                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition-colors group-hover:bg-emerald-700 group-hover:text-white">
                                        <Icon className="h-6 w-6" />
                                    </div>
                                    <h2 className="mt-5 text-xl font-bold text-slate-950">{seg.title}</h2>
                                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{seg.desc}</p>
                                    </div>
                                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                                    Ver solução para este segmento <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                                </div>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </section>
        </PublicLayout>
    );
}
