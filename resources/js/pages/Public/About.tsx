import { Layers, ShieldCheck, Zap, Target } from 'lucide-react';
import PublicLayout from '../../components/Public/PublicLayout';
import SeoHead from '../../components/Public/SeoHead';
import ScreenPreview from '../../components/Public/ScreenPreview';

export default function About() {
    return (
        <PublicLayout>
            <SeoHead
                title="Quem Somos"
                description="Conheça a história e a arquitetura do CoelhoPDV: plataforma brasileira criada para unificar PDV, Controle de Caixa, Estoque, Delivery, WhatsApp com IA e NFC-e."
                canonicalPath="/quem-somos"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Quem Somos', url: '/quem-somos' },
                ]}
            />

            <section className="overflow-hidden border-b border-violet-100 bg-[linear-gradient(115deg,#fff_0%,#f8f5fc_55%,#eee7fb_100%)] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8">
                    <div className="max-w-2xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Quem Somos</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            PDV, mesas, cozinha e delivery no CoelhoPDV.
                        </h1>
                        <p className="mt-6 text-lg leading-relaxed text-slate-600">
                            O CoelhoPDV reúne ferramentas que aparecem nas telas do sistema: frente de caixa, gestão de mesas, painel de delivery, quadro de preparo da cozinha e cardápio digital para computador e celular.
                        </p>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            No dashboard, a tela inicial apresenta faturamento, pedidos, canais de venda, formas de pagamento, produtos mais vendidos e pedidos recentes. Os módulos de PDV e delivery mantêm suas telas próprias para registrar vendas e acompanhar entregas.
                        </p>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_dashboard.png"
                        alt="Dashboard CoelhoPDV mostrando faturamento, pedidos, delivery ativo, vendas por canal, formas de pagamento, produtos mais vendidos e pedidos recentes"
                        title="Dashboard — tela inicial"
                        caption="Faturamento, pedidos, canais de venda, pagamentos e itens mais vendidos."
                        priority
                    />
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
                <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
                    {[
                        {
                            icon: Zap,
                            title: 'Velocidade no Caixa',
                            desc: 'Menos cliques para fechar uma venda, calcular troco e imprimir o comprovante em PDF.',
                        },
                        {
                            icon: Layers,
                            title: 'Tudo Integrado',
                            desc: 'PDV, Caixa, Estoque, Delivery, CRM e NFC-e compartilhando a mesma base de dados.',
                        },
                        {
                            icon: ShieldCheck,
                            title: 'Segurança Multi-Loja',
                            desc: 'Isolamento rigoroso por loja: seus clientes, produtos e sessões de WhatsApp são só seus.',
                        },
                        {
                            icon: Target,
                            title: 'IA com Propósito',
                            desc: 'Usamos inteligência artificial onde ela resolve problemas reais: atender no WhatsApp e descrever produtos.',
                        },
                    ].map((item) => {
                        const Icon = item.icon;
                        return (
                            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                                    <Icon className="h-5 w-5" />
                                </div>
                                <h2 className="mt-4 text-base font-bold text-slate-950">{item.title}</h2>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                            </div>
                        );
                    })}
                </div>

            </section>
        </PublicLayout>
    );
}
