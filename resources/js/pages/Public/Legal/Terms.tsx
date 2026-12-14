import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';

export default function Terms() {
    return (
        <PublicLayout>
            <SeoHead
                title="Termos de Uso do CoelhoPDV"
                description="Regras de acesso e utilização do CoelhoPDV, incluindo responsabilidades de lojistas, usuários, integrações, pedidos, pagamentos e emissão fiscal."
                canonicalPath="/termos-de-uso"
            />
            <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                <div className="overflow-hidden rounded-[1.7rem] border border-violet-100 bg-white shadow-sm shadow-violet-950/[0.04]">
                    <div className="border-b border-violet-100 bg-[linear-gradient(115deg,#fff,#f4effa)] px-6 py-8 sm:px-10 sm:py-10">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Documento de utilização</p>
                        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Termos de Uso</h1>
                        <p className="mt-3 text-sm text-slate-600">CoelhoPDV · Atualizado em 12 de dezembro de 2026</p>
                    </div>
                    <div className="space-y-8 px-6 py-8 text-sm leading-7 text-slate-600 sm:px-10 sm:py-10">
                        <p className="text-base leading-7 text-slate-700">
                            Estes Termos regulam o acesso ao sistema CoelhoPDV, incluindo PDV e caixa, catálogo, estoque, CRM, mesas e comandas, cozinha (KDS), delivery, cardápio digital, integrações de mensagens e recursos fiscais. Leia também a <a href="/privacidade" className="font-semibold text-violet-800 underline underline-offset-2">Política de Privacidade</a>.
                        </p>

                        <section id="aceitacao" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">1. Aceitação e quem utiliza o serviço</h2>
                            <p>Ao cadastrar uma loja, acessar uma conta ou usar uma funcionalidade pública do CoelhoPDV, a pessoa responsável e os usuários autorizados concordam com estes Termos e com a legislação aplicável. Se você não tiver poderes para representar a loja, não deve aceitar os Termos em nome dela.</p>
                            <p>“Loja” ou “estabelecimento” é o negócio cadastrado na plataforma. “Usuário” é a pessoa convidada ou autorizada pela loja. Visitantes do cardápio digital e consumidores que fazem pedidos são tratados conforme a relação comercial mantida com o estabelecimento e as informações exibidas no momento do pedido.</p>
                        </section>

                        <section id="servico" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">2. O que o CoelhoPDV oferece</h2>
                            <p>O CoelhoPDV fornece software para apoiar rotinas comerciais, como registrar vendas, acompanhar caixa, organizar produtos, clientes, mesas, preparo e entregas, publicar cardápios e conectar serviços de terceiros. Os módulos disponíveis podem variar conforme a configuração da loja, o plano ou a oferta contratada e a disponibilidade das integrações.</p>
                            <p>A plataforma é uma ferramenta de apoio. Ela não substitui a avaliação profissional contábil, fiscal, jurídica, financeira ou de segurança alimentar da loja, nem decide em nome dela quais produtos vender, preços cobrar, tributos aplicar ou pedidos aceitar.</p>
                        </section>

                        <section id="conta" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">3. Cadastro, acesso e usuários</h2>
                            <p>Para abrir uma conta, podem ser solicitados tipo e número de CPF ou CNPJ, razão social ou nome, nome fantasia, telefone, endereço, logotipo e dados do responsável, além de login, e-mail e senha. A loja deve fornecer informações corretas e mantê-las atualizadas.</p>
                            <p>A loja é responsável por controlar quem recebe acesso, atribuir permissões compatíveis com as funções de cada pessoa, proteger credenciais e avisar o CoelhoPDV prontamente sobre suspeita de uso não autorizado. Cada usuário deve utilizar sua própria conta; credenciais não devem ser compartilhadas. A loja responde pelas ações realizadas por seus usuários, sem prejuízo da apuração de falhas atribuíveis ao serviço.</p>
                            <p>O CoelhoPDV pode solicitar confirmação de identidade ou da representação da loja quando isso for necessário para proteger a conta, cumprir a lei ou atender uma solicitação sensível. Contas podem ser recusadas, limitadas ou suspensas nos casos descritos nestes Termos e na legislação.</p>
                        </section>

                        <section id="responsabilidades" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">4. Responsabilidades da loja</h2>
                            <p>A loja responde por seus produtos e serviços, preços, disponibilidade, estoque, descrição de itens, adicionais, horários, taxas e áreas de entrega, endereço, políticas de troca e cancelamento, atendimento ao consumidor e cumprimento das obrigações legais da atividade. Antes de publicar o cardápio ou aceitar pedidos, deve revisar as informações e testar suas configurações.</p>
                            <p>Ao inserir dados de clientes, funcionários ou terceiros, a loja deve ter finalidade e fundamento legal adequados, fornecer avisos de privacidade quando necessários, respeitar os direitos dos titulares e limitar o acesso interno. A loja não deve cadastrar dados excessivos, dados sensíveis sem necessidade ou informações de pessoas sem autorização ou outra base legal aplicável.</p>
                            <p>A loja é responsável por definir e conferir classificação tributária, CFOP, NCM, CRT, CSC, certificado digital, numeração e demais configurações fiscais. Também deve verificar documentos fiscais antes da transmissão e tratar rejeições ou contingências com orientação contábil. O CoelhoPDV não garante autorização da SEFAZ nem substitui o emissor, contador ou autoridade fiscal.</p>
                        </section>

                        <section id="consumidores" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">5. Cardápio, pedidos e relação com consumidores</h2>
                            <p>Quando um estabelecimento publica um cardápio ou recebe pedidos pelo CoelhoPDV, o estabelecimento é, em regra, o vendedor e responsável por confirmar disponibilidade, preço final, prazo, entrega, cobrança, cancelamento, reembolso, emissão fiscal e suporte ao consumidor. O CoelhoPDV fornece a tecnologia para exibir o cardápio e encaminhar informações do pedido; não se torna vendedor dos produtos apenas por disponibilizar essa tecnologia.</p>
                            <p>O consumidor deve conferir itens, adicionais, endereço, taxas, valores e condições antes de concluir o pedido. A loja deve disponibilizar seus canais de atendimento e cumprir os direitos do consumidor aplicáveis. Esta cláusula não limita direitos obrigatórios nem exclui responsabilidade legal que não possa ser afastada.</p>
                        </section>

                        <section id="integracoes" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">6. Integrações e serviços de terceiros</h2>
                            <p>Algumas funções dependem de terceiros, como meios de pagamento, WhatsApp, serviços de inteligência artificial, geocodificação e SEFAZ. A disponibilidade, regras, tarifas, limites, segurança e tratamento de dados desses serviços também estão sujeitos aos termos e políticas dos respectivos fornecedores. O CoelhoPDV não controla alterações, interrupções ou decisões tomadas por esses terceiros, mas isso não afasta deveres que sejam legalmente atribuídos ao CoelhoPDV.</p>
                            <p>Para conectar uma conta, número de telefone, certificado ou meio de pagamento, a loja declara possuir autorização para fazê-lo e deve manter suas credenciais sob controle. No WhatsApp, a loja deve respeitar as regras da plataforma, obter as autorizações necessárias para comunicações e evitar mensagens ilícitas, abusivas ou não solicitadas. O fornecedor pode limitar ou interromper integrações conforme suas próprias regras.</p>
                            <p>O CoelhoPDV não recebe nem decide disputas comerciais entre a loja e o consumidor apenas por registrar uma transação. Aprovação, liquidação, estorno e contestação de pagamentos podem depender do provedor selecionado e de seus procedimentos.</p>
                        </section>

                        <section id="ia" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">7. Recursos automatizados e inteligência artificial</h2>
                            <p>Quando a loja ativa recursos de atendimento automatizado ou geração de descrições, mensagens, dados do catálogo e contexto operacional podem ser processados por fornecedores de inteligência artificial para executar a solicitação. Respostas podem estar incompletas ou incorretas e devem ser revisadas por uma pessoa antes de orientar consumidores, alterar um pedido, publicar conteúdo ou embasar decisões comerciais.</p>
                            <p>A loja permanece responsável por revisar instruções, respostas, preços, disponibilidade, taxas e mensagens antes de disponibilizá-las. Recursos automatizados não devem ser utilizados como aconselhamento jurídico, médico, fiscal ou financeiro.</p>
                        </section>

                        <section id="pagamentos" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">8. Planos, valores e pagamentos</h2>
                            <p>Os recursos, limites, preços, forma e periodicidade de cobrança, quando aplicáveis, são aqueles apresentados na oferta, proposta ou instrumento aceito pela loja. A confirmação de um pedido ou pagamento pode depender do provedor de pagamento escolhido. Tarifas de terceiros, tributos e condições específicas devem ser conferidos antes da contratação.</p>
                            <p>O CoelhoPDV não presume renovação automática, período de teste, reembolso ou prazo de cancelamento além do que estiver expressamente informado na oferta aplicável ou exigido por lei. Alterações comerciais devem ser comunicadas pelos meios adequados e não afastam direitos legais da loja ou do consumidor.</p>
                        </section>

                        <section id="uso-proibido" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">9. Uso permitido e condutas proibidas</h2>
                            <p>A plataforma deve ser utilizada para atividades lícitas e conforme estes Termos. É proibido tentar acessar contas, dados ou infraestrutura sem autorização; interferir na disponibilidade ou segurança do serviço; enviar código malicioso, spam ou conteúdo fraudulento; violar direitos de terceiros; manipular pagamentos ou documentos; contornar controles de acesso; ou usar integrações para assédio, fraude ou comunicações não autorizadas.</p>
                            <p>Também é proibido usar o CoelhoPDV para atividades ilícitas, vender produtos cuja comercialização seja proibida ou armazenar dados sem relação com a operação da loja. O CoelhoPDV pode preservar evidências e tomar medidas necessárias diante de suspeita razoável de abuso, respeitando a lei e a possibilidade de contestação quando cabível.</p>
                        </section>

                        <section id="conteudo" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">10. Conteúdo e propriedade intelectual</h2>
                            <p>O software, sua marca, interface, documentação e componentes pertencem ao CoelhoPDV ou a seus licenciantes e são protegidos por direitos aplicáveis. Durante a vigência do acesso, a loja recebe uma licença limitada, não exclusiva, intransferível e revogável para usar os módulos disponibilizados, sem adquirir propriedade sobre o sistema.</p>
                            <p>A loja mantém responsabilidade pelo conteúdo que envia, incluindo logotipos, imagens, vídeos, textos, cadastros e marcas de terceiros. Ela concede ao CoelhoPDV autorização limitada para hospedar, reproduzir tecnicamente e exibir esse conteúdo somente para operar, prestar suporte e proteger as funcionalidades contratadas. A loja declara possuir os direitos e autorizações necessários.</p>
                        </section>

                        <section id="disponibilidade" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">11. Disponibilidade, manutenção e alterações</h2>
                            <p>O CoelhoPDV busca manter o serviço funcional, mas não promete operação ininterrupta ou livre de erros. Podem ocorrer manutenção, atualização, falha de rede, indisponibilidade de fornecedores, eventos de segurança ou força maior. Quando viável, alterações relevantes ou manutenções programadas serão comunicadas pelos canais disponíveis.</p>
                            <p>Funcionalidades podem ser corrigidas, atualizadas ou descontinuadas por motivos técnicos, legais ou comerciais. Quando a mudança afetar materialmente uma oferta contratada, o CoelhoPDV adotará comunicação e tratamento compatíveis com o contrato e a legislação.</p>
                        </section>

                        <section id="suspensao" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">12. Suspensão, encerramento e dados</h2>
                            <p>O acesso pode ser limitado ou suspenso quando necessário para conter risco de segurança, cumprir determinação legal, responder a uso ilícito ou proteger usuários, terceiros e a própria plataforma. Sempre que permitido e razoável, a loja será informada do motivo e poderá apresentar esclarecimentos ou corrigir a situação.</p>
                            <p>Para solicitar encerramento da conta ou tratar de dados após o término, a loja deve contatar contato@coelhopdv.com.br. O CoelhoPDV analisará a solicitação e, observadas as obrigações legais, fiscais, a defesa de direitos e limitações técnicas, poderá eliminar ou anonimizar dados. Registros que devam ser mantidos por lei ou para exercício regular de direitos poderão permanecer pelo período necessário. Não há promessa de eliminação imediata de cópias técnicas ou backups.</p>
                        </section>

                        <section id="responsabilidade" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">13. Responsabilidade</h2>
                            <p>Cada parte responde por suas próprias ações, obrigações e violações. A loja responde pela operação comercial, conteúdo e dados que insere, instruções que fornece e permissões concedidas a seus usuários. O CoelhoPDV responde nos limites de suas obrigações legais e contratuais por danos diretamente atribuíveis a seus atos ou omissões, conforme a legislação aplicável.</p>
                            <p>Nenhuma cláusula exclui responsabilidade que não possa ser excluída por lei, direitos assegurados pelo Código de Defesa do Consumidor quando aplicável, nem deveres relativos à proteção de dados. A loja deve cooperar na apuração de incidentes e reclamações relacionados a sua operação.</p>
                        </section>

                        <section id="alteracoes" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">14. Alterações destes Termos</h2>
                            <p>Estes Termos podem ser atualizados para refletir mudanças no serviço, na legislação ou em medidas de segurança. A versão vigente ficará publicada nesta página com sua data de atualização. Mudanças materiais serão comunicadas por meio razoável quando exigido ou apropriado. O uso posterior à vigência da nova versão significa ciência das regras atualizadas, sem eliminar direitos legais ou exigências de consentimento específico.</p>
                        </section>

                        <section id="lei-contato" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">15. Lei aplicável e contato</h2>
                            <p>Aplicam-se as leis da República Federativa do Brasil. Eventuais controvérsias serão submetidas ao foro competente conforme a legislação aplicável, preservadas regras obrigatórias de competência e proteção do consumidor.</p>
                            <p>Dúvidas, notificações ou solicitações relacionadas a estes Termos podem ser encaminhadas para <a href="mailto:contato@coelhopdv.com.br?subject=Termos%20de%20Uso" className="font-semibold text-violet-800 underline underline-offset-2">contato@coelhopdv.com.br</a>.</p>
                        </section>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
