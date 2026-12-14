import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    FileCheck2,
    MessageSquareText,
    MonitorSmartphone,
    PackageCheck,
    Truck,
} from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

const MODULES = [
    {
        icon: MonitorSmartphone,
        title: 'PDV & Controle de Caixa',
        desc: 'Frente de caixa rápido com complementos, cálculo automático de troco, sangrias, suprimentos, trava de horário de funcionamento e recibo em PDF.',
        href: '/funcionalidades/pdv-e-caixa',
        image: '/images/fotos_sistema/tela_pdv.png',
        imageAlt: 'Frente de caixa CoelhoPDV com produtos, quantidades, valores, cliente opcional e opções de pagamento',
        imageTitle: 'Produtos e pagamento no PDV',
        imageCaption: 'Catálogo, quantidades, total do pedido e meios de pagamento na mesma tela.',
    },
    {
        icon: Truck,
        title: 'Delivery & Área de Entrega',
        desc: 'Painel por status, notificação sonora global, modal de aprovação/recusa em 1 clique, taxa fixa por bairro e cálculo por km com raio máximo.',
        href: '/funcionalidades/delivery-e-frete',
        image: '/images/fotos_sistema/tela_pedidos_delivery.png',
        imageAlt: 'Painel de delivery com colunas de pedidos aguardando aprovação, em preparo, prontos, em entrega e entregues',
        imageTitle: 'Pedidos separados por etapa',
        imageCaption: 'Aprovação, preparo, despacho e entrega aparecem em colunas próprias.',
    },
    {
        icon: MessageSquareText,
        title: 'WhatsApp com Bot de IA',
        desc: 'Conexão via QR Code com sessão isolada. O bot consulta frete, respeita horários da loja, evita duplicidade e cria pedidos direto no Delivery.',
        href: '/funcionalidades/whatsapp-ia',
        image: '/images/fotos_sistema/tela_cardapio_digital_celular.png',
        imageAlt: 'Cardápio digital CoelhoPDV no celular com categorias e produtos disponíveis para pedido',
        imageTitle: 'O cardápio que o cliente consulta',
        imageCaption: 'A vitrine digital mostra categorias e produtos; o bot usa esse catálogo no atendimento.',
    },
    {
        icon: PackageCheck,
        title: 'Estoque, Complementos & CRM',
        desc: 'Grupos de complementos obrigatórios ou opcionais, melhoria de descrições com IA, ajuste manual de estoque e CRM com múltiplos endereços.',
        href: '/funcionalidades/estoque-e-crm',
        image: '',
        imageAlt: '',
        imageTitle: '',
        imageCaption: '',
    },
    {
        icon: FileCheck2,
        title: 'Emissão Fiscal (NFC-e)',
        desc: 'Configuração de certificado digital, CSC, série e numeração. Emissão de NFC-e diretamente do pedido e download do DANFE em PDF.',
        href: '/funcionalidades/emissao-nfce',
        image: '/images/fotos_sistema/tela_pdv.png',
        imageAlt: 'Pedido no PDV CoelhoPDV com produtos, cliente opcional e formas de pagamento',
        imageTitle: 'A venda que origina o documento',
        imageCaption: 'A captura mostra o pedido no PDV; a NFC-e é emitida a partir dessa venda.',
    },
];

export default function FeaturesIndex() {
    return (
        <PublicLayout>
            <SeoHead
                title="Funcionalidades"
                description="Explore todas as funcionalidades do CoelhoPDV: PDV, Controle de Caixa, Estoque, Complementos, Delivery, CRM, NFC-e e WhatsApp Bot com IA."
                canonicalPath="/funcionalidades"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Funcionalidades', url: '/funcionalidades' },
                ]}
            />

            <section className="border-b border-violet-100 bg-[linear-gradient(115deg,#fff,#f4effb)] py-16 sm:py-20">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                    <p className="text-xs font-bold uppercase tracking-widest text-violet-700">Funcionalidades</p>
                    <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                        PDV, controle de caixa, delivery, estoque, CRM e NFC-e
                    </h1>
                    <p className="mt-4 text-lg text-slate-600">
                        Abra cada módulo para consultar as tarefas, configurações e telas disponíveis no CoelhoPDV.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
                <div className="grid gap-6 md:grid-cols-2">
                    {MODULES.map((mod) => {
                        const Icon = mod.icon;
                        return (
                            <Link
                                key={mod.href}
                                href={mod.href}
                                className="group overflow-hidden rounded-[1.4rem] border border-violet-100 bg-white transition-all hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl hover:shadow-violet-950/5"
                            >
                                        {mod.image && (
                                            <div className="border-b border-violet-50 bg-[#f7f4fb] p-4">
                                                <ScreenPreview
                                                    src={mod.image}
                                                    alt={mod.imageAlt}
                                                    title={mod.imageTitle}
                                                    caption={mod.imageCaption}
                                                />
                                            </div>
                                        )}
                                        <div className="flex h-full flex-col justify-between p-6 sm:p-7">
                                            <div>
                                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-700 group-hover:text-white">
                                        <Icon className="h-6 w-6" />
                                    </div>
                                    <h2 className="mt-5 text-xl font-bold text-slate-950">{mod.title}</h2>
                                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{mod.desc}</p>
                                            </div>
                                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700">
                                    Ver detalhes do módulo <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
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
