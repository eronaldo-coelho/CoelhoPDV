import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function Markets() {
    return (
        <PublicLayout>
            <SeoHead
                title="Sistema PDV para Mercados e Mercearias"
                description="Controle de estoque, frente de caixa ágil com múltiplas formas de pagamento, fechamento conferido e emissão de NFC-e para mercados e mercearias."
                canonicalPath="/segmentos/mercados-e-mercearias"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Segmentos', url: '/segmentos' },
                    { name: 'Mercados & Mercearias', url: '/segmentos/mercados-e-mercearias' },
                ]}
            />
            <section className="overflow-hidden border-b border-lime-100 bg-[linear-gradient(115deg,#fff,#f4f8e9)] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-800">Mercados &amp; Mercearias</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            Estoque atualizado e caixa conferido no fim do dia
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Controle entradas, ajustes manuais de estoque, categorias e emita NFC-e com rapidez no atendimento.
                        </p>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_pdv.png"
                        alt="Frente de caixa CoelhoPDV com produtos e total da venda para atendimento de varejo alimentar"
                        title="Atendimento direto no caixa."
                        caption="A tela do PDV mantém os itens e o total da venda à vista."
                        priority
                    />
                </div>
            </section>
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="grid items-start gap-8 lg:grid-cols-[0.72fr_1.28fr]">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-lime-800">Rotina sem complicação</p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Venda registrada, estoque acompanhado.</h2>
                        <p className="mt-3 text-sm leading-relaxed text-slate-600">Um fluxo direto para atender no caixa e manter o controle operacional do estabelecimento.</p>
                    </div>
                <div className="rounded-2xl border border-lime-100 bg-white p-8 shadow-sm shadow-lime-950/[0.03]">
                    <ul className="space-y-3.5 text-sm text-slate-700">
                        {[
                            'Baixa automática de estoque a cada venda no PDV',
                            'Ajuste manual de estoque e gestão em massa de produtos e categorias',
                            'Recebimento em PIX, Dinheiro (com troco), Crédito e Débito',
                            'Emissão de NFC-e e download do DANFE em PDF',
                        ].map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                </div>
                <div className="mt-10 grid items-center gap-8 rounded-[1.7rem] border border-lime-100 bg-[#f7f8f2] p-6 sm:grid-cols-[1fr_1.1fr] sm:p-9">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Visão da operação</p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Tenha contexto além do balcão.</h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">A tela inicial mostra faturamento do dia, pedidos, entregas ativas, faturamento do PDV e o indicador de estoque baixo.</p>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_dashboard.png"
                        alt="Dashboard CoelhoPDV com faturamento de hoje, pedidos, deliveries ativos, faturamento do PDV e indicador de estoque baixo"
                        title="Indicadores da tela inicial"
                        caption="Faturamento, pedidos e alerta de estoque baixo — não é a tela de ajuste de estoque."
                    />
                </div>
                <div className="flex justify-center">
                    <Link href="/cadastro" className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-violet-800">
                        Organizar meu mercado agora <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    );
}
