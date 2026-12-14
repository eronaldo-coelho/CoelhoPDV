import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';
import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';
import ScreenPreview from '../../../components/Public/ScreenPreview';

export default function WhatsappAi() {
    return (
        <PublicLayout>
            <SeoHead
                title="WhatsApp Bot com IA"
                description="Atendimento automático no WhatsApp via QR Code com IA: consulta cardápio, calcula frete por bairro ou km, evita pedidos duplicados e cria pedidos no Delivery."
                canonicalPath="/funcionalidades/whatsapp-ia"
                breadcrumbs={[
                    { name: 'Início', url: '/' },
                    { name: 'Funcionalidades', url: '/funcionalidades' },
                    { name: 'WhatsApp com IA', url: '/funcionalidades/whatsapp-ia' },
                ]}
            />

            <section className="overflow-hidden border-b border-violet-100 bg-[linear-gradient(115deg,#fff_0%,#f8f5fc_55%,#eee7fb_100%)] py-14 sm:py-20">
                <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
                    <div className="max-w-2xl lg:py-8">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">WhatsApp &amp; Inteligência Artificial</p>
                        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl">
                            O bot consulta o cardápio, calcula o frete e registra pedidos
                        </h1>
                        <p className="mt-4 text-lg leading-relaxed text-slate-600">
                            Conecte o WhatsApp da sua loja via QR Code. O bot entende o cardápio, calcula o frete e registra o pedido direto no painel de Delivery.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Link href="/cadastro" className="inline-flex items-center gap-2 rounded-xl bg-violet-800 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/15 transition hover:-translate-y-0.5 hover:bg-violet-900">
                                Conectar meu WhatsApp ao CoelhoPDV <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link href="/funcionalidades/delivery-e-frete" className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white/80 px-5 py-3 text-sm font-semibold text-violet-900 hover:bg-white">
                                Ver painel de delivery
                            </Link>
                        </div>
                    </div>
                    <ScreenPreview
                        src="/images/fotos_sistema/tela_cardapio_digital_computador.png"
                        alt="Cardápio digital CoelhoPDV no computador com busca, categorias Lanches e Bebidas e produtos com fotos, descrições e preços"
                        title="Cardápio digital — computador"
                        caption="A página exibe Lanches e Bebidas, com cartões de produto, foto, descrição e preço."
                        priority
                    />
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mb-8 max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Atendimento conectado à operação</p>
                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">O cardápio aberto no navegador e o pedido encaminhado ao Delivery.</h2>
                </div>
                <div className="grid gap-8 md:grid-cols-2">
                    <div className="rounded-2xl border border-violet-100 bg-white p-7 shadow-sm shadow-violet-950/[0.03]">
                        <h2 className="text-xl font-bold text-slate-950">Conexão &amp; Controle</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Sessão isolada por loja via QR Code com reconexão automática',
                                'Ative ou pause o bot a qualquer momento sem desconectar o WhatsApp',
                                'Nome do atendente e instruções de atendimento personalizáveis',
                                'Contexto em tempo real: horários, status aberta/fechada, endereço e cardápio ativo',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-2xl border border-violet-100 bg-[#f7f4fb] p-7">
                        <h2 className="text-xl font-bold text-slate-950">Frete &amp; Criação de Pedidos</h2>
                        <ul className="mt-4 space-y-3 text-sm text-slate-600">
                            {[
                                'Consulta interna de frete por bairro ou distância (OpenStreetMap + Haversine)',
                                'Respeita regras de complementos obrigatórios e opcionais',
                                'Trava anti-duplicidade (20s) e cadastro automático do cliente no CRM',
                                'Aviso automático no WhatsApp quando a loja confirma ou despacha o pedido',
                            ].map((item) => (
                                <li key={item} className="flex items-start gap-2.5">
                                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="mt-12 grid items-center gap-8 rounded-2xl border border-violet-100 bg-[#f7f4fb] p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_14rem]">
                    <div>
                        <p className="border-l-2 border-violet-700 pl-3 text-xs font-bold uppercase tracking-[0.16em] text-violet-800">Versão para celular</p>
                        <h2 className="mt-3 text-xl font-bold text-slate-950">Categorias e produtos em uma coluna.</h2>
                        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">A imagem mostra a busca no topo, o filtro Todos, as categorias Lanches e Bebidas e os cartões de produtos com nome, descrição e preço.</p>
                    </div>
                    <figure className="mx-auto w-full max-w-[13rem]">
                        <img
                            src="/images/fotos_sistema/tela_cardapio_digital_celular.png"
                            alt="Versão móvel do cardápio CoelhoPDV com busca, filtro de categorias e cartões de lanches com foto e preço"
                            loading="lazy"
                            className="block h-auto w-full rounded-xl border border-slate-200 shadow-md"
                        />
                        <figcaption className="mt-2 text-center text-xs font-semibold text-slate-700">Cardápio no celular</figcaption>
                    </figure>
                </div>

            </section>
        </PublicLayout>
    );
}
