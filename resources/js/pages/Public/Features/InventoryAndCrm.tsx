import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';

export default function InventoryAndCrm() {
    return (
        <PublicLayout>
            <SeoHead
                title="Estoque, Complementos e CRM"
                description="Controle de estoque com ajuste manual, grupos de complementos obrigatórios e opcionais, melhoria de descrições com IA e CRM com múltiplos endereços."
                canonicalPath="/funcionalidades/estoque-e-crm"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Funcionalidades', url: '/funcionalidades' },
                    { name: 'Estoque & CRM', url: '/funcionalidades/estoque-e-crm' },
                ]}
            />

            <section className="overflow-hidden border-b border-violet-100 bg-white py-14 sm:py-20">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Estoque &amp; Relacionamento</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            Catálogo estruturado, estoque sob controle e CRM completo
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Organize produtos, categorias e adicionais com regras claras e mantenha o histórico completo de cada cliente.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold text-violet-900">
                            <span className="rounded-md bg-violet-50 px-3 py-1.5">Produtos e categorias</span>
                            <span className="rounded-md bg-violet-50 px-3 py-1.5">Complementos</span>
                            <span className="rounded-md bg-violet-50 px-3 py-1.5">Histórico de clientes</span>
                        </div>
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mb-8 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Dados que trabalham juntos</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Seu catálogo não termina no cadastro do produto.</h2>
                </div>
                <div className="grid gap-8 md:grid-cols-2">
                    <div className="rounded-2xl border border-violet-100 bg-white p-7 shadow-sm shadow-violet-950/[0.03]">
                        <h2 className="text-xl font-bold text-slate-950">Estoque &amp; Complementos</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Controle de quantidade em estoque com ajuste manual e exclusão em massa',
                                'Grupos de complementos obrigatórios ou opcionais com mínimo e máximo',
                                'Geração e melhoria automática de descrições de produtos com IA',
                                'Ativação e inativação rápida de itens no PDV e no Bot do WhatsApp',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-2xl border border-violet-100 bg-[#f7f4fb] p-7">
                        <h2 className="text-xl font-bold text-slate-950">CRM de Clientes</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Cadastro de clientes com telefone/WhatsApp, CPF e histórico de compras',
                                'Múltiplos endereços por cliente com definição de endereço principal',
                                'Cadastro automático pelo Bot do WhatsApp ao finalizar um pedido',
                                'Vínculo rápido do cliente diretamente na tela do PDV',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-violet-100 bg-violet-50/70 p-6 sm:flex-row sm:items-center sm:justify-between">
                    <p className="max-w-xl text-sm leading-relaxed text-slate-700">Do item ativo no PDV ao cliente identificado na venda, cada parte ajuda a manter o cadastro útil para o dia a dia.</p>
                    <Link href="/cadastro" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-violet-800 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-900">
                        Organizar meu estoque e clientes <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    );
}
