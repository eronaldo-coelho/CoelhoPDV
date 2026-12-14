import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function Nfce() {
    return (
        <PublicLayout>
            <SeoHead
                title="Emissão Fiscal NFC-e"
                description="Configure certificado digital, CSC, série e numeração no CoelhoPDV. Emita NFC-e diretamente dos pedidos e baixe o DANFE em PDF."
                canonicalPath="/funcionalidades/emissao-nfce"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Funcionalidades', url: '/funcionalidades' },
                    { name: 'Emissão NFC-e', url: '/funcionalidades/emissao-nfce' },
                ]}
            />

            <section className="overflow-hidden bg-[#211536] py-14 text-white sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.86fr_1.14fr] lg:px-8">
                    <div className="max-w-xl">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-300">Fiscal / NFC-e</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                            Emissão de NFC-e integrada às suas vendas
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-violet-100/80">
                            Sem precisar redigitar itens em emissores externos. Emita a Nota Fiscal de Consumidor Eletrônica direto do pedido.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link href="/cadastro" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-violet-950 transition hover:-translate-y-0.5 hover:bg-violet-50">
                                Começar a emitir NFC-e <ArrowRight className="h-4 w-4" />
                            </Link>
                            <span className="self-center text-xs text-violet-200">Configuração individual por loja</span>
                        </div>
                    </div>
                    <div className="rounded-[1.8rem] bg-white/10 p-2 ring-1 ring-white/15 sm:p-3">
                        <ScreenPreview
                            src="/images/fotos_sistema/tela_pdv.png"
                            alt="Tela de venda do CoelhoPDV, origem dos pedidos para emissão fiscal integrada"
                            title="A venda começa nesta tela do PDV."
                            caption="A captura mostra produtos, itens do pedido e formas de pagamento; a NFC-e é emitida a partir da venda."
                            priority
                        />
                    </div>
                </div>
            </section>

            <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[0.7fr_1.3fr] lg:px-8">
                <div className="max-w-sm">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Preparação e emissão</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Configurações sob controle da loja.</h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">Configure os dados fiscais da unidade e acompanhe os documentos emitidos em um fluxo conectado à venda.</p>
                </div>
                <div className="rounded-2xl border border-violet-100 bg-white p-7 shadow-sm shadow-violet-950/[0.04] sm:p-9">
                    <h2 className="text-xl font-bold text-slate-950">Recursos Fiscais</h2>
                    <ul className="mt-5 grid gap-4 text-sm text-slate-600 sm:grid-cols-2">
                        {[
                            'Configuração simplificada de certificado digital, CSC, série e numeração',
                            'Suporte a ambiente de homologação e produção por loja',
                            'Emissão da NFC-e com um clique a partir dos pedidos do PDV',
                            'Listagem completa de documentos emitidos e download do DANFE em PDF',
                        ].map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                <span>{item}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </PublicLayout>
    );
}
