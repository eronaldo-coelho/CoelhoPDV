import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function Restaurants() {
    return (
        <PublicLayout>
            <SeoHead
                title="Sistema PDV para Restaurantes e Lanchonetes"
                description="Frente de caixa rápido com complementos obrigatórios e opcionais, controle de caixa por turno, delivery integrado e NFC-e para restaurantes e lanchonetes."
                canonicalPath="/segmentos/restaurantes-e-lanchonetes"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Segmentos', url: '/segmentos' },
                    { name: 'Restaurantes & Lanchonetes', url: '/segmentos/restaurantes-e-lanchonetes' },
                ]}
            />
            <section className="overflow-hidden border-b border-orange-100 bg-[linear-gradient(115deg,#fff,#fff8ef)] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:px-8">
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-700">Restaurantes &amp; Lanchonetes</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            PDV, mesas, comandas e painel de cozinha
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Configure grupos de complementos (ponto da carne, molhos, adicionais pagos, combos) e opere balcão e retirada no mesmo painel.
                        </p>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_comanda_mesas.png"
                        alt="Tela de mesas e comandas CoelhoPDV com a disposição do salão e acompanhamento das mesas"
                        title="Mesas e comandas do salão"
                        caption="Veja total de mesas, ocupação, lugares, consumo em aberto e ação Abrir Comanda."
                        priority
                    />
                </div>
            </section>
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="grid items-start gap-8 lg:grid-cols-[0.75fr_1.25fr]">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Recursos para restaurante</p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Venda no PDV, comanda no salão, preparo no KDS.</h2>
                        <p className="mt-3 text-sm leading-relaxed text-slate-600">As telas abaixo mostram o catálogo e os meios de pagamento no PDV e as filas por etapa na cozinha.</p>
                    </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-8">
                    <ul className="space-y-3.5 text-sm text-slate-700">
                        {[
                            'Lançamento rápido no PDV com seleção de complementos e observações',
                            'Controle de caixa com abertura, sangria, suprimento e trava de horário',
                            'Impressão de comprovante em PDF e emissão de NFC-e direto do pedido',
                            'Bot no WhatsApp que responde o cardápio e envia pedidos para retirada ou entrega',
                        ].map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                </div>
                <div className="mt-10 grid items-start gap-6 md:grid-cols-2">
                    <ScreenPreview src="/images/fotos_sistema/tela_pdv.png" alt="PDV CoelhoPDV com catálogo de produtos, itens do pedido, cliente opcional e pagamentos" title="Balcão / Frente de caixa" caption="Produtos e categorias à esquerda; itens, total e pagamento do pedido à direita." />
                    <ScreenPreview src="/images/fotos_sistema/tela_cozinha_kds.png" alt="Painel de cozinha KDS CoelhoPDV com colunas aguardando preparo, em preparo e pronto para entrega" title="Cozinha / KDS" caption="Comandas de mesa e delivery agrupadas pelo estágio de preparo." />
                </div>
                <div className="flex justify-center">
                    <Link href="/cadastro" className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-violet-800">
                        Criar conta para meu restaurante <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    );
}
