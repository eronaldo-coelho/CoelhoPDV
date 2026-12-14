import PublicLayout from '../../../components/Public/PublicLayout';
import SeoHead from '../../../components/Public/SeoHead';

export default function Privacy() {
    return (
        <PublicLayout>
            <SeoHead
                title="Política de Privacidade (LGPD)"
                description="Saiba quais dados o CoelhoPDV trata, para quais finalidades, como funcionam as integrações, os direitos previstos na LGPD e como solicitar atendimento."
                canonicalPath="/privacidade"
            />
            <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                <div className="overflow-hidden rounded-[1.7rem] border border-violet-100 bg-white shadow-sm shadow-violet-950/[0.04]">
                    <div className="border-b border-violet-100 bg-[linear-gradient(115deg,#fff,#f4effa)] px-6 py-8 sm:px-10 sm:py-10">
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-700">Dados pessoais e LGPD</p>
                        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">Política de Privacidade (LGPD)</h1>
                        <p className="mt-3 text-sm text-slate-600">CoelhoPDV · Atualizada em 12 de dezembro de 2026</p>
                    </div>
                    <div className="space-y-8 px-6 py-8 text-sm leading-7 text-slate-600 sm:px-10 sm:py-10">
                        <p className="text-base leading-7 text-slate-700">
                            Esta Política explica como dados pessoais são tratados quando lojistas, usuários, consumidores e visitantes utilizam o CoelhoPDV, inclusive o PDV, CRM, delivery, cardápio digital, WhatsApp, pagamentos e funções fiscais. Leia também os <a href="/termos-de-uso" className="font-semibold text-violet-800 underline underline-offset-2">Termos de Uso</a>.
                        </p>

                        <section id="responsavel-papeis" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">1. Quem trata os dados e em qual papel</h2>
                            <p>“CoelhoPDV” é a marca da plataforma e o canal de contato indicado nesta Política. Para dados necessários à criação e administração de contas, autenticação, segurança, suporte e operação do próprio serviço, o fornecedor do CoelhoPDV atua como controlador, definindo as finalidades e os meios desse tratamento.</p>
                            <p>Quando uma loja cadastra consumidores, registra pedidos, endereços, preferências ou histórico no CRM e no delivery, a loja normalmente decide por que e como utilizar esses dados e atua como controladora. Nesses fluxos, o CoelhoPDV trata os dados para operar a ferramenta conforme as instruções e configurações da loja, atuando como operador quando essa for a relação efetiva. O papel de cada parte depende da atividade concreta e não altera as responsabilidades previstas na LGPD.</p>
                            <p>Para exercer direitos sobre um cadastro ou pedido feito em determinada loja, o consumidor deve procurar primeiro o estabelecimento que recebeu o pedido. O CoelhoPDV poderá encaminhar ou apoiar a solicitação quando atuar como operador e quando a lei ou o contrato exigir.</p>
                        </section>

                        <section id="dados-coletados" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">2. Dados que podem ser tratados</h2>
                            <p><strong className="text-slate-800">Cadastro da loja e do responsável:</strong> tipo e número de CPF ou CNPJ, razão social ou nome, nome fantasia, telefone, endereço, e-mail, nome do responsável, login, senha e logotipo. A senha é processada para autenticação e não deve ser compartilhada pelo usuário.</p>
                            <p><strong className="text-slate-800">Acesso e segurança:</strong> identificador do usuário e da loja, permissões, registros de login, endereço IP, navegador ou agente do dispositivo, data e hora, sessões, ações realizadas e informações técnicas de requisições necessárias para diagnóstico e segurança. Registros técnicos podem conter partes de requisições ou respostas da aplicação; por isso, usuários devem evitar inserir dados pessoais desnecessários em observações e campos livres.</p>
                            <p><strong className="text-slate-800">Clientes e contatos da loja:</strong> nome, telefone e WhatsApp, e-mail, CPF ou CNPJ, data de nascimento, gênero, foto, endereços, preferências, observações, profissão, empresa, origem do cadastro, segmentação, pontos de fidelidade e métricas de compras, quando a loja inserir ou importar esses campos.</p>
                            <p><strong className="text-slate-800">Pedidos e entrega:</strong> itens, quantidades, complementos, preços, descontos, cupons, valores, forma e situação do pagamento, canal, status do pedido, observações, nome do destinatário, endereço e instruções de entrega. Dependendo da função, o endereço pode incluir CEP, rua, número, complemento, bairro, cidade, estado e coordenadas aproximadas.</p>
                            <p><strong className="text-slate-800">Cardápio e mensagens:</strong> informações de produtos e da loja publicadas pelo estabelecimento; dados fornecidos pelo consumidor ao montar um pedido; número do remetente e conteúdo de mensagens recebidas, incluindo texto e legendas de mídia quando processadas pelo bot de WhatsApp.</p>
                            <p><strong className="text-slate-800">Pagamentos e fiscal:</strong> identificadores de transação e do provedor, valor, status, método, dados de cobrança e confirmação. Para emissão fiscal, a loja pode cadastrar CNPJ, inscrição estadual, endereço, regime tributário, certificado digital, senha do certificado, CSC, série, numeração e dados fiscais dos produtos. Documentos fiscais podem conter dados do pedido e do consumidor exigidos pela operação.</p>
                            <p>Nem todos esses dados são obrigatórios em toda função. A loja e o usuário devem fornecer somente os dados necessários à finalidade informada e não devem cadastrar dados sensíveis, documentos ou dados de menores sem necessidade e fundamento legal adequado.</p>
                        </section>

                        <section id="fontes-finalidades" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">3. De onde vêm os dados e para que são usados</h2>
                            <p>Os dados podem ser fornecidos diretamente por quem cria uma conta, por usuários autorizados da loja, por consumidores que consultam o cardápio ou fazem pedidos, por arquivos que a loja importa, ou por integrações que a própria loja conecta. Também podem ser produzidos automaticamente durante o uso, como logs de acesso, eventos de pedido e status de pagamento.</p>
                            <p>O tratamento pode ser necessário para criar e administrar contas, autenticar usuários, aplicar permissões, registrar vendas e comandas, manter CRM e endereços, calcular entregas, encaminhar pedidos, enviar atualizações, processar pagamentos, emitir documentos fiscais, prestar suporte, prevenir fraude e abuso, manter segurança e disponibilidade, cumprir obrigações legais e regulatórias e defender direitos em processos ou disputas.</p>
                            <p>Conforme a atividade, as bases legais podem incluir execução de contrato ou procedimentos preliminares, cumprimento de obrigação legal ou regulatória, exercício regular de direitos, legítimo interesse avaliado conforme a LGPD, proteção do crédito ou consentimento. A base aplicável depende do dado, da finalidade e de quem é o controlador. Quando o tratamento depender de consentimento, ele poderá ser revogado, observadas as consequências legais e operacionais da revogação.</p>
                        </section>

                        <section id="integracoes" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">4. Integrações e compartilhamento</h2>
                            <p>O CoelhoPDV não precisa compartilhar todos os dados com todos os fornecedores. O compartilhamento ocorre conforme a função utilizada e pode envolver prestadores que hospedam, mantêm ou protegem a aplicação; provedores de pagamento, como Mercado Pago e, quando habilitado, Asaas; serviços de WhatsApp e conexão de mensagens; serviços de inteligência artificial, incluindo Groq quando o recurso correspondente estiver ativo; geocodificação, como OpenStreetMap/Nominatim; e autoridades fiscais, como a SEFAZ, quando a loja transmite documentos fiscais.</p>
                            <p>Esses fornecedores recebem apenas os dados necessários ao serviço acionado, mas podem atuar sob suas próprias políticas e instruções. O estabelecimento também pode compartilhar dados com seus próprios funcionários, entregadores, contadores ou parceiros por meio de permissões e funções que configurar. A loja deve avaliar quem recebe acesso e orientar seus usuários.</p>
                            <p>Em pedidos de cartão ou outras modalidades, informações fornecidas durante o pagamento podem ser encaminhadas ao provedor selecionado para autorização e processamento. O CoelhoPDV pode registrar identificadores, valores e status da transação. O tratamento dos dados pelo provedor é regido também pelos avisos e termos desse fornecedor.</p>
                            <p>Quando a loja ativa o bot de WhatsApp, mensagens, número do remetente, histórico recente da conversa e contexto necessário da loja — como catálogo, horários, taxas de entrega e pedidos associados ao telefone — podem ser enviados ao serviço de inteligência artificial configurado para gerar uma resposta ou apoiar o atendimento. Quando uma solicitação de geocodificação é feita, componentes do endereço podem ser enviados ao serviço de mapas para calcular a localização ou o frete. Informações fiscais e dados da operação podem ser transmitidos à autoridade competente quando a loja solicita a emissão.</p>
                            <p>Os fornecedores e locais de processamento disponíveis podem mudar conforme a integração e a configuração ativa. Alguns prestadores podem tratar dados fora do Brasil. Nesses casos, o tratamento e eventuais transferências internacionais devem observar as exigências e salvaguardas previstas na LGPD e na regulamentação aplicável. Para detalhes atuais de um fornecedor específico, consulte também a política do próprio fornecedor e contate o CoelhoPDV.</p>
                        </section>

                        <section id="inteligencia-artificial" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">5. Inteligência artificial e automação</h2>
                            <p>Recursos de bot e geração de descrições são opcionais e dependem de ativação pela loja. Para responder a uma conversa, o sistema pode encaminhar a mensagem e o contexto recente relevante a um provedor de IA. Para sugerir uma descrição, podem ser enviados nome, categoria e descrição atual do produto. O histórico de conversa pode ser mantido temporariamente em cache para continuidade do atendimento.</p>
                            <p>Respostas automáticas podem conter erros, omissões ou informações desatualizadas. A loja deve revisar configurações, catálogo, preços, taxas e instruções e monitorar a qualidade do atendimento. O recurso não deve ser utilizado para decisões exclusivamente automatizadas que produzam efeitos legais ou relevantes sobre pessoas sem análise humana e sem os requisitos previstos na legislação.</p>
                        </section>

                        <section id="cookies" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">6. Cookies, sessões e tecnologias locais</h2>
                            <p>O acesso autenticado utiliza mecanismos de sessão e cookies estritamente necessários para manter a navegação, reconhecer a autenticação e proteger solicitações. A aplicação também pode utilizar armazenamento técnico do navegador para funções essenciais. A configuração efetiva de duração e segurança pode variar conforme o ambiente e as definições operacionais.</p>
                            <p>Não identificamos no código público da aplicação uma integração de publicidade comportamental. Serviços de hospedagem, segurança ou infraestrutura podem adicionar mecanismos próprios, e integrações externas podem utilizar suas próprias tecnologias. O navegador permite restringir cookies, mas isso pode impedir login ou outras funções essenciais.</p>
                        </section>

                        <section id="retencao" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">7. Retenção, exclusão e cópias técnicas</h2>
                            <p>Os dados são mantidos pelo tempo necessário para a finalidade que justificou sua coleta, para prestar o serviço, cumprir obrigações legais, fiscais e regulatórias, manter registros de segurança e exercer ou defender direitos. O prazo concreto varia por categoria e obrigação; esta Política não promete um prazo único de eliminação para todos os dados.</p>
                            <p>Após o encerramento de uma conta ou solicitação válida, os dados poderão ser eliminados ou anonimizados quando isso for tecnicamente possível e não houver obrigação ou fundamento para retê-los. Dados de pedidos e documentos fiscais podem permanecer mesmo após exclusão de um cadastro de cliente quando forem necessários para histórico da venda ou cumprimento legal. Cópias em backups e registros técnicos podem persistir pelo ciclo operacional de retenção e não ficam necessariamente acessíveis para uso cotidiano.</p>
                            <p>Para pedir encerramento, acesso, correção ou exclusão de dados da conta, o administrador da loja pode escrever para contato@coelhopdv.com.br. A solicitação não substitui pedidos que devem ser dirigidos à própria loja quando ela for controladora dos dados de seus consumidores.</p>
                        </section>

                        <section id="seguranca" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">8. Segurança da informação</h2>
                            <p>O CoelhoPDV adota controles técnicos e organizacionais compatíveis com a operação, que incluem separação de registros por loja, controle de permissões por usuário, autenticação e armazenamento de senhas em formato protegido. O acesso administrativo deve ser limitado a pessoas que necessitem dele para suas funções. Nenhum sistema conectado à internet pode ter segurança absoluta, e não é possível garantir risco zero.</p>
                            <p>A loja deve proteger dispositivos, senhas, certificados, CSC, sessões de WhatsApp e contas de provedores, remover acessos de pessoas que deixem a equipe e avisar rapidamente sobre suspeita de incidente. Se ocorrer incidente envolvendo dados pessoais, cada parte adotará as medidas e comunicações que lhe couberem conforme a LGPD e a regulamentação aplicável.</p>
                        </section>

                        <section id="direitos" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">9. Direitos dos titulares</h2>
                            <p>Nos termos da LGPD, o titular pode solicitar confirmação da existência de tratamento, acesso, correção de dados incompletos ou inexatos, anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade, portabilidade quando regulamentada e aplicável, informação sobre compartilhamentos, informação sobre a possibilidade de negar consentimento e suas consequências, revogação do consentimento e revisão de decisões automatizadas nos casos previstos em lei.</p>
                            <p>Solicitações podem ser enviadas para <a href="mailto:contato@coelhopdv.com.br?subject=Privacidade%20e%20LGPD" className="font-semibold text-violet-800 underline underline-offset-2">contato@coelhopdv.com.br</a>, com o assunto “Privacidade e LGPD”. Para localizar os dados e proteger terceiros, poderemos solicitar informações razoáveis para confirmar a identidade e o vínculo com a conta. Não envie senha, certificado digital, CSC ou dados completos de cartão por e-mail.</p>
                            <p>Quando a solicitação disser respeito a compras, cadastro ou atendimento de uma loja, o estabelecimento responsável pode ser o controlador e o canal mais adequado. O CoelhoPDV encaminhará ou apoiará a solicitação conforme seu papel e os limites legais. O titular também pode peticionar perante a Autoridade Nacional de Proteção de Dados (ANPD), conforme a legislação.</p>
                        </section>

                        <section id="menores" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">10. Dados de crianças e adolescentes</h2>
                            <p>O CoelhoPDV é uma ferramenta de gestão comercial, não direcionada a crianças. Lojistas não devem cadastrar dados de crianças ou adolescentes sem necessidade, autorização ou outra hipótese legal aplicável e sem observar o melhor interesse, as regras específicas da LGPD e demais normas de proteção. Se você acredita que dados de uma criança foram inseridos indevidamente, contate o estabelecimento e o canal de privacidade.</p>
                        </section>

                        <section id="atualizacoes" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">11. Atualizações desta Política</h2>
                            <p>Esta Política pode ser revista quando houver alterações no produto, nas integrações ou nas obrigações legais. A versão vigente e sua data de atualização ficarão disponíveis nesta página. Se uma mudança exigir consentimento ou comunicação específica, serão adotadas as medidas previstas na lei.</p>
                        </section>

                        <section id="contato" className="space-y-3">
                            <h2 className="text-xl font-bold text-slate-950">12. Contato sobre privacidade</h2>
                            <p>Para dúvidas e solicitações relacionadas a dados pessoais, escreva para <a href="mailto:contato@coelhopdv.com.br?subject=Privacidade%20e%20LGPD" className="font-semibold text-violet-800 underline underline-offset-2">contato@coelhopdv.com.br</a> com o assunto “Privacidade e LGPD”. Informe a loja ou conta relacionada e descreva o pedido, sem incluir credenciais ou documentos além do necessário para localizar e validar a solicitação.</p>
                        </section>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
