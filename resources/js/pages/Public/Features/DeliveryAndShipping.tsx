import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function DeliveryAndShipping() {
    return (
        <PublicLayout>
            <SeoHead
                title="Delivery e Área de Entrega"
                description="Painel de pedidos Delivery com notificação sonora em tempo real, aprovação em 1 clique, taxa fixa por bairro ou cálculo automático por km."
                canonicalPath="/funcionalidades/delivery-e-frete"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Funcionalidades', url: '/funcionalidades' },
                    { name: 'Delivery & Frete', url: '/funcionalidades/delivery-e-frete' },
                ]}
            />

            <section className="overflow-hidden border-b border-amber-100 bg-[#fffaf0] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.12fr_0.88fr] lg:px-8">
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_pedidos_delivery.png"
                        alt="Quadro de pedidos de delivery CoelhoPDV dividido por status de preparo e entrega"
                        title="Colunas para cada etapa do pedido."
                        caption="Aguardando aprovação, em preparo, pronto para entrega e saiu para entrega."
                        priority
                    />
                    <div className="max-w-xl lg:pl-3">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">Delivery / Operação</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            Acompanhe cada pedido até a entrega
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Acompanhe cada pedido da entrada até a entrega, com alerta sonoro global em qualquer tela do sistema e cálculo preciso de frete.
                        </p>
                        <Link href="/cadastro" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-violet-800 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/15 transition hover:-translate-y-0.5 hover:bg-violet-900">
                            Configurar meu Delivery agora <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mb-8 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Uma rota clara para cada pedido</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Da confirmação à porta do cliente.</h2>
                </div>
                <div className="grid gap-8 md:grid-cols-2">
                    <div className="rounded-2xl border border-amber-100 bg-white p-7 shadow-sm shadow-amber-950/[0.03]">
                        <h2 className="text-xl font-bold text-slate-950">Painel &amp; Notificações</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Fluxo claro por status: Pendente, Preparando, Saiu para entrega e Entregue',
                                'Notificação global em segundo plano com som configurável (6 opções ou silencioso)',
                                'Modal de aprovação ou recusa imediata com todos os itens e endereço',
                                'Suporte a pedidos Delivery e Retirada no Balcão',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-2xl border border-violet-100 bg-[#f7f4fb] p-7">
                        <h2 className="text-xl font-bold text-slate-950">Área e Taxas de Entrega</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Configuração de latitude/longitude da loja e raio máximo em km',
                                'Cálculo automático por distância (valor por km)',
                                'Tabela de taxas fixas por bairro com prioridade sobre o cálculo por km',
                                'Notificação automática no WhatsApp do cliente a cada mudança de status',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl bg-violet-950 p-5 text-white sm:justify-between sm:px-7">
                    <p className="text-sm font-medium text-violet-100">Pedidos Delivery e Retirada no Balcão no mesmo painel.</p>
                    <Link href="/funcionalidades/whatsapp-ia" className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-violet-200">Ver WhatsApp com IA <ArrowRight className="h-4 w-4" /></Link>
                </div>
            </section>
        </PublicLayout>
    );
}
