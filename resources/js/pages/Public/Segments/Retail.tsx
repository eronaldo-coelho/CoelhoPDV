import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function Retail() {
    return (
        <PublicLayout>
            <SeoHead
                title="Sistema PDV e CRM para Lojas e Varejo"
                description="Gestão multi-loja com CRM de clientes, múltiplos endereços, PDV rápido, estoque e emissão de NFC-e para lojas de varejo, adegas e conveniências."
                canonicalPath="/segmentos/lojas-e-varejo"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Segmentos', url: '/segmentos' },
                    { name: 'Lojas & Varejo', url: '/segmentos/lojas-e-varejo' },
                ]}
            />
            <section className="overflow-hidden border-b border-violet-100 bg-[#211536] py-14 text-white sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Lojas &amp; Varejo</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                            PDV, histórico de clientes e gestão multi-loja para varejo
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-violet-100/80">
                            Ideal para adegas, conveniências e varejo em geral que precisam de CRM integrado ao caixa e personalização de marca.
                        </p>
                    </div>
                    <div className="rounded-[1.8rem] bg-white/10 p-2 ring-1 ring-white/15 sm:p-3">
                        <ScreenPreview
                            src="/images/fotos_sistema/tela_pdv.png"
                            alt="PDV CoelhoPDV com catálogo de produtos, cliente opcional e opções de pagamento para concluir uma venda"
                            title="Venda, cliente e pagamento na mesma tela."
                            caption="A captura mostra o catálogo do PDV, o seletor de cliente e PIX, dinheiro, crédito e débito."
                            priority
                        />
                    </div>
                </div>
            </section>
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="grid items-start gap-8 lg:grid-cols-[0.72fr_1.28fr]">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Relacionamento que acompanha a venda</p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Da primeira compra a cada nova unidade.</h2>
                        <p className="mt-3 text-sm leading-relaxed text-slate-600">O caixa e o CRM ajudam a manter o histórico do cliente presente na rotina da loja.</p>
                    </div>
                <div className="rounded-2xl border border-violet-100 bg-white p-8 shadow-sm shadow-violet-950/[0.03]">
                    <ul className="space-y-3.5 text-sm text-slate-700">
                        {[
                            'CRM com histórico de compras e múltiplos endereços por cliente',
                            'Personalização da loja com logo e paleta de cores própria',
                            'Arquitetura multi-loja com isolamento completo por unidade',
                            'Comprovante em PDF e emissão de NFC-e integrada',
                        ].map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                </div>
                <div className="mt-10 grid items-center gap-8 rounded-[1.7rem] border border-violet-100 bg-[#f7f4fb] p-6 sm:grid-cols-[1fr_1.1fr] sm:p-9">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Resumo do turno</p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Faturamento, pedidos e produtos mais vendidos.</h2>
                        <p className="mt-2 text-sm leading-relaxed text-slate-600">No dashboard, acompanhe os valores do dia, a divisão por canal, as formas de pagamento e os pedidos recentes.</p>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_dashboard.png"
                        alt="Dashboard CoelhoPDV com faturamento, pedidos, vendas por canal, formas de pagamento, mais vendidos e pedidos recentes"
                        title="Dashboard da loja"
                        caption="Resumo de vendas e pedidos, separado do cadastro de clientes e do ajuste de estoque."
                    />
                </div>
                <div className="flex justify-center">
                    <Link href="/cadastro" className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-6 py-3.5 text-sm font-semibold text-white hover:bg-violet-800">
                        Criar conta para minha loja <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    );
}
