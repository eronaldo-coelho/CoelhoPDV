import { Link } from '@inertiajs/react';
import { Mail, MessageSquare, Clock, ArrowRight } from 'lucide-react';
import PublicLayout from '../../components/Public/PublicLayout';
import SeoHead from '../../components/Public/SeoHead';

export default function Contact() {
    return (
        <PublicLayout>
            <SeoHead
                title="Contato"
                description="Entre em contato com a equipe do CoelhoPDV para tirar dúvidas sobre implantação, planos multi-loja, emissão de NFC-e e integração com WhatsApp."
                canonicalPath="/contato"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Contato', url: '/contato' },
                ]}
            />

            <section className="border-b border-violet-100 bg-[linear-gradient(115deg,#fff,#f3eef9)] py-16 sm:py-20">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                    <p className="text-xs font-bold uppercase tracking-widest text-violet-700">Contato</p>
                    <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                        Fale com a equipe do CoelhoPDV
                    </h1>
                    <p className="mt-4 text-lg text-slate-600">
                        Tem dúvidas sobre emissão de NFC-e, configuração de áreas de entrega ou planos para múltiplas lojas? Estamos prontos para ajudar.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="grid gap-8 md:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                            <Mail className="h-5 w-5" />
                        </div>
                        <h2 className="mt-4 text-base font-bold text-slate-950">E-mail Comercial</h2>
                        <p className="mt-2 text-sm text-slate-600">Para dúvidas sobre planos, parcerias e implantação.</p>
                        <a href="mailto:contato@coelhopdv.com.br" className="mt-4 inline-block text-sm font-semibold text-violet-700 hover:underline">
                            contato@coelhopdv.com.br
                        </a>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                            <MessageSquare className="h-5 w-5" />
                        </div>
                        <h2 className="mt-4 text-base font-bold text-slate-950">Suporte Técnico</h2>
                        <p className="mt-2 text-sm text-slate-600">Atendimento para configuração de certificado NFC-e e WhatsApp.</p>
                        <a href="mailto:suporte@coelhopdv.com.br" className="mt-4 inline-block text-sm font-semibold text-violet-700 hover:underline">
                            suporte@coelhopdv.com.br
                        </a>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                            <Clock className="h-5 w-5" />
                        </div>
                        <h2 className="mt-4 text-base font-bold text-slate-950">Horário de Atendimento</h2>
                        <p className="mt-2 text-sm text-slate-600">Segunda a sexta-feira, das 08h às 18h (horário de Brasília).</p>
                    </div>
                </div>

                <div className="mt-12 flex flex-col gap-6 overflow-hidden rounded-[1.7rem] border border-violet-100 bg-white p-6 shadow-sm shadow-violet-950/[0.04] sm:p-8 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Próximo passo</p>
                        <h2 className="mt-2 text-xl font-bold text-slate-950">Quer começar pela sua rotina?</h2>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">Conte se sua prioridade é organizar o caixa, acompanhar pedidos de delivery ou configurar a emissão de NFC-e. A equipe direciona sua conversa para esse assunto.</p>
                        <Link
                            href="/cadastro"
                            className="mt-5 inline-flex shrink-0 items-center gap-2 rounded-xl bg-violet-800 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-900"
                        >
                            Criar conta grátis <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                    <div className="grid shrink-0 gap-2 text-xs font-semibold text-slate-700 sm:grid-cols-3 lg:w-[28rem] lg:grid-cols-1">
                        <span className="rounded-xl bg-violet-50 px-4 py-3">PDV e fechamento de caixa</span>
                        <span className="rounded-xl bg-violet-50 px-4 py-3">Pedidos e área de entrega</span>
                        <span className="rounded-xl bg-violet-50 px-4 py-3">Configuração fiscal NFC-e</span>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
