import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function PosAndCash() {
    return (
        <PublicLayout>
            <SeoHead
                title="PDV e Controle de Caixa"
                description="Frente de caixa rápido com complementos, múltiplas formas de pagamento, sangrias, suprimentos, trava por horário de funcionamento e recibo em PDF."
                canonicalPath="/funcionalidades/pdv-e-caixa"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Funcionalidades', url: '/funcionalidades' },
                    { name: 'PDV & Caixa', url: '/funcionalidades/pdv-e-caixa' },
                ]}
            />

            <section className="overflow-hidden border-b border-violet-100 bg-[linear-gradient(115deg,#fff_0%,#fbf9fe_52%,#f0eafa_100%)] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Frente de Caixa</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            PDV ágil no balcão e controle rigoroso de caixa
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Lance vendas presenciais em segundos com seleção de complementos, aplicação de descontos, vínculo opcional com cliente do CRM e geração de comprovante em PDF.
                        </p>
                        <Link href="/cadastro" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-violet-800 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/15 transition hover:-translate-y-0.5 hover:bg-violet-900">
                            Testar PDV e Caixa na minha loja <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_pdv.png"
                        alt="Frente de caixa CoelhoPDV mostrando produtos, carrinho e formas de pagamento na interface roxa"
                        title="Catálogo e pagamento no caixa."
                        caption="Produtos, categorias, cliente opcional, subtotal, total e opções PIX, dinheiro, crédito e débito."
                        priority
                    />
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mb-8 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Do lançamento ao fechamento</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Rapidez na venda. Clareza na conferência.</h2>
                </div>
                <div className="grid gap-8 md:grid-cols-2">
                    <div className="rounded-2xl border border-violet-100 bg-white p-7 shadow-sm shadow-violet-950/[0.03]">
                        <h2 className="text-xl font-bold text-slate-950">Operação de PDV</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Seleção rápida de produtos por categoria e busca instantânea',
                                'Suporte completo a grupos de complementos obrigatórios e opcionais',
                                'Pagamentos em PIX, Dinheiro (com cálculo de troco), Crédito e Débito',
                                'Emissão de comprovante/recibo em PDF e NFC-e direto do pedido',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-2xl border border-violet-100 bg-[#f7f4fb] p-7">
                        <h2 className="text-xl font-bold text-slate-950">Controle de Caixa</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Abertura de caixa com registro de valor inicial',
                                'Movimentações de sangria e suprimento com histórico',
                                'Fechamento de caixa com conferência de valores por forma de pagamento',
                                'Trava opcional por horário de funcionamento cadastrado na loja',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

            </section>
        </PublicLayout>
    );
}
