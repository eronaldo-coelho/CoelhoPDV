import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function Pizzerias() {
    return (
        <PublicLayout>
            <SeoHead
                title="Sistema para Pizzarias e Delivery"
                description="Gerencie pedidos de delivery com alerta sonoro, taxa fixa por bairro ou cálculo por km, e atendimento automático no WhatsApp com IA."
                canonicalPath="/segmentos/pizzarias-e-delivery"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Segmentos', url: '/segmentos' },
                    { name: 'Pizzarias & Delivery', url: '/segmentos/pizzarias-e-delivery' },
                ]}
            />
            <section className="overflow-hidden border-b border-rose-100 bg-[linear-gradient(115deg,#fff,#fff3f2)] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.12fr_0.88fr] lg:px-8">
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_pedidos_delivery.png"
                        alt="Painel de delivery CoelhoPDV organizando pedidos por etapas para uma operação de pizzaria"
                        title="Pedidos separados por status"
                        caption="Aguardando aprovação, em preparo, pronto, saiu para entrega e entregue."
                        priority
                    />
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-700">Pizzarias &amp; Delivery</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            Pedidos do WhatsApp no painel de delivery
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            O bot do CoelhoPDV calcula o frete pelo bairro ou distância, registra o pedido no painel e avisa o cliente automaticamente a cada etapa.
                        </p>
                    </div>
                </div>
            </section>
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="grid items-start gap-8 lg:grid-cols-[0.7fr_1.3fr]">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-700">Frete, pedido e preparo</p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Pedido recebido. Cozinha avisada. Cliente informado.</h2>
                        <p className="mt-3 text-sm leading-relaxed text-slate-600">O painel lista pedidos por etapa e exibe cliente, endereço, itens e pagamento.</p>
                    </div>
                <div className="rounded-2xl border border-rose-100 bg-white p-8 shadow-sm shadow-rose-950/[0.03]">
                    <ul className="space-y-3.5 text-sm text-slate-700">
                        {[
                            'Cálculo de frete por tabela de bairros ou raio em km',
                            'Alerta sonoro global em qualquer tela quando chega pedido novo',
                            'Modal de aprovação/recusa rápida com todos os itens e endereço',
                            'Notificação automática no WhatsApp quando o pedido sai para entrega',
                        ].map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                </div>
                <div className="mt-10 grid items-center gap-8 rounded-[1.7rem] bg-[#211536] p-6 text-white sm:grid-cols-[1fr_auto] sm:p-9">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-300">Cardápio no celular</p>
                        <h2 className="mt-2 text-2xl font-bold">Busca, categorias, fotos e preços no celular.</h2>
                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-violet-100/75">A tela mostra a busca do cardápio, filtros de categoria e cartões de produtos como coxinha, enroladinho, esfirra e pastel.</p>
                    </div>
                    <ScreenPreview src="/images/fotos_sistema/tela_cardapio_digital_celular.png" alt="Cardápio digital CoelhoPDV no celular com categorias Lanches e Bebidas, busca e produtos como coxinha, enroladinho, esfirra, pastel e refrigerantes" title="Cardápio digital no celular" caption="Busca, categorias, fotos, descrições e preços visíveis para o cliente." device="phone" />
                </div>
                <div className="flex justify-center">
                    <Link href="/cadastro" className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-violet-800">
                        Começar no meu delivery <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    );
}
