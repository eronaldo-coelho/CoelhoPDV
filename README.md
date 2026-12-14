<p align="center">
  <img src="https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/coelhopdv.png" alt="CoelhoPDV" width="220">
</p>

# CoelhoPDV

<p align="center">
  <strong>Gestão comercial completa para restaurantes, lanchonetes, pizzarias, mercados e varejo.</strong>
</p>

O **CoelhoPDV** é uma plataforma SaaS multi-loja que reúne vendas, caixa, delivery, salão, cozinha, estoque, CRM, cupons, cardápio digital, pagamentos Pix e emissão fiscal em uma única solução. Cada estabelecimento possui dados, usuários, configurações e permissões isolados, podendo operar em mais de um canal com uma visão centralizada do negócio.

## Visão geral

O sistema foi criado para acompanhar o atendimento desde o pedido até a entrega ou retirada:

1. O vendedor registra pedidos no PDV ou cria vendas de delivery.
2. Produtos e complementos são selecionados, com cupom e forma de pagamento.
3. O pedido é contabilizado no caixa e o estoque é atualizado automaticamente.
4. Pedidos de mesa são enviados para a cozinha e acompanhados pelo status de preparo.
5. O cliente recebe pelo canal presencial, delivery ou cardápio digital.
6. O administrador acompanha faturamento, produtos, canais e indicadores no dashboard.

## Principais módulos

- **Dashboard** — faturamento, pedidos, delivery ativo, ticket médio, canais de venda e produtos mais vendidos.
- **PDV e caixa** — venda rápida por busca ou código de barras, complementos, cupons, troco e pagamentos.
- **Mesas e comandas** — abertura de sessões, consumo por mesa, divisão de atendimento e fechamento da conta.
- **Cozinha (KDS)** — visualização e controle dos pedidos em preparo, prontos e entregues.
- **Delivery** — pedidos, status, entregadores, áreas de entrega, frete por bairro e alerta sonoro.
- **Estoque e produtos** — categorias, custos, preços, estoque mínimo, movimentações e importação.
- **Complementos** — grupos de adicionais com regras de obrigatoriedade, mínimo e máximo.
- **CRM de clientes** — cadastro, endereços, histórico de compras e recuperação de clientes.
- **Cupons** — desconto percentual ou de valor fixo, período de validade e limite de uso.
- **Cardápio digital** — catálogo público responsivo, carrinho, cálculo de frete e pedidos por Pix ou cartão.
- **WhatsApp** — conexão por QR Code, monitoramento da instância e atendimento automatizado por bot.
- **Pagamentos** — cobranças Pix com Asaas ou Mercado Pago e confirmação por webhook.
- **Fiscal** — configuração da loja e emissão de NFC-e/NF-e com DANFCE/DANFE em PDF.
- **Compras e fornecedores** — entradas de mercadorias e atualização do estoque recebido.
- **Histórico de vendas** — consulta e cancelamento conforme as permissões do usuário.
- **Administração da plataforma** — lojas, planos, usuários, recursos e auditoria centralizados.

## Capturas do sistema

### Dashboard administrativo

![Dashboard administrativo](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_dashboard.png)

Visão geral das vendas, pedidos, delivery, faturamento, formas de pagamento e produtos mais vendidos.

### Frente de caixa (PDV)

![Frente de caixa](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_pdv.png)

Venda rápida por categoria ou código de barras, com seleção de cliente, cupom, forma de pagamento e geração de cobrança.

### Comandas e mesas

![Comandas e mesas](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_comanda_mesas.png)

Controle das mesas e sessões abertas, consumo da comanda e acompanhamento da conta.

### Cozinha — KDS

![Painel da cozinha](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_cozinha_kds.png)

Painel operacional para acompanhar pedidos em preparo e atualizar os itens enviados à cozinha.

### Pedidos de delivery

![Pedidos de delivery](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_pedidos_delivery.png)

Gestão dos pedidos em andamento, status de entrega, clientes e canais de venda.

### Cardápio digital no computador

![Cardápio digital desktop](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_cardapio_digital_computador.png)

Catálogo público para navegação por categorias, seleção de produtos e complementos e fechamento do pedido.

### Cardápio digital no celular

![Cardápio digital mobile](https://raw.githubusercontent.com/eronaldo-coelho/CoelhoPDV/main/public/images/fotos_sistema/tela_cardapio_digital_celular.png)

Experiência responsiva para clientes fazerem pedidos pelo celular.

## Como os módulos se conectam

```mermaid
flowchart LR
    A[Cliente ou vendedor] --> B[PDV / Delivery / Mesa / Cardápio]
    B --> C[Pedido e itens]
    C --> D[Estoque]
    C --> E[Caixa]
    C --> F[Cozinha]
    C --> G[Cliente e CRM]
    C --> H[Pix / Cartão / Dinheiro]
    C --> I[NFC-e / NF-e]
    F --> J[Garçom / Entregador]
    J --> K[Pedido concluído]
```

## Arquitetura e stack

### Backend

- PHP 8.3+
- Laravel 13
- Inertia.js 3
- Laravel Sanctum
- PostgreSQL, MySQL/MariaDB ou SQLite
- DomPDF para comprovantes e documentos
- NFePHP para NFC-e e NF-e
- API REST para aplicativo móvel e integrações

### Frontend

- React 19
- TypeScript
- Tailwind CSS 4
- Vite 8
- Lucide React
- Framer Motion

### Integrações

- Asaas — cobrança Pix e subcontas
- Mercado Pago — OAuth, Point e cobrança Pix
- WhatsApp — API de sessão e bot de atendimento
- Groq — geração assistida de descrições de produtos
- Importador de cardápios — serviço Node.js separado

## Arquitetura multi-loja

O CoelhoPDV opera no modelo SaaS multi-tenant:

- A loja é identificada pelo registro `Store`.
- Usuários, produtos, clientes, pedidos e caixas estão isolados por `store_id`.
- Usuários recebem funções e permissões granulares.
- Os planos controlam módulos habilitados e limite de usuários.
- Domínios e subdomínios podem apontar para o cardápio público da loja.
- O painel administrativo da plataforma permite gerenciar lojas e recursos.

Os principais perfis internos incluem dashboard, PDV, caixa, salão, cozinha, garçom, delivery, estoque, CRM, cupons, compras, fiscal, configurações e auditoria.

## Planos disponíveis

| Plano | Usuários | Recursos principais |
|---|---:|---|
| Básico | até 2 | Dashboard, PDV, caixa, estoque, clientes e cupons |
| Profissional | até 10 | Recursos do Básico, delivery, WhatsApp e gestão de usuários |
| Enterprise | ilimitados | Todos os recursos, incluindo emissão fiscal |

Os recursos efetivamente liberados podem ser personalizados pelas configurações e permissões da instalação.

## Requisitos

- PHP 8.3 ou superior
- Composer
- Node.js e npm
- Banco de dados SQLite, MySQL/MariaDB ou PostgreSQL
- Extensões PHP exigidas pelo Laravel e pelos módulos fiscais
- Certificado digital A1, CNPJ e CSC somente para emissão fiscal em produção

## Instalação local

Na raiz do projeto:

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
```

Configure o banco de dados no arquivo `.env`. Para SQLite, você pode manter `DB_CONNECTION=sqlite` e criar o arquivo de banco:

```bash
touch database/database.sqlite
php artisan migrate --seed
npm run build
```

Inicie o ambiente de desenvolvimento:

```bash
php artisan serve
npm run dev
```

A aplicação ficará disponível em `http://127.0.0.1:8000` por padrão.

Para usar o atalho de desenvolvimento completo configurado pelo projeto:

```bash
composer run dev
```

## API REST

A API utiliza Laravel Sanctum e autenticação por token. Ela permite operar vendas, delivery, mesas, cozinha, garçom, caixa, cupons, clientes, categorias e produtos.

Entre os recursos disponíveis estão:

- Login e sessão por token
- Dashboard e vendas
- Produtos por código de barras
- Sincronização de catálogo e estoque
- Mesas e sessões
- Pedidos de delivery
- Tickets da cozinha
- Atendimento de garçom
- Clientes e endereços
- Cupons e complementos
- Geração e consulta de cobranças Pix

A documentação detalhada da API móvel está disponível em [`API_MOBILE_PIX.md`](API_MOBILE_PIX.md).

## Serviços auxiliares

### WhatsApp

O diretório `whatsapp-service/` contém o serviço Node.js usado pela integração com WhatsApp. Consulte o próprio projeto e suas variáveis antes de iniciar o serviço.

### Importação de cardápios

O diretório `menu-import-worker/` contém o worker responsável pela importação assíncrona de ativos e dados de cardápios.

## Configurações opcionais

Algumas integrações exigem credenciais adicionais no `.env`:

```dotenv
GROQ_API_KEYS=
GROQ_MODEL=llama-3.1-8b-instant

MP_CLIENT_ID=
MP_CLIENT_SECRET=
MP_REDIRECT_URI=https://seu-dominio/mercadopago/callback
MP_WEBHOOK_URL=https://seu-dominio/mercadopago/webhook
MP_WEBHOOK_SECRET=

MENU_IMPORT_API_URL=
MENU_IMPORT_WORKER_TOKEN=
```

As configurações de loja, forma de pagamento, certificado fiscal e dados da empresa devem ser preenchidas pela área administrativa da aplicação.

## Testes

Execute a suíte automatizada com:

```bash
php artisan test
```

Para executar apenas o conjunto relevante durante o desenvolvimento:

```bash
php artisan test --compact
```

## Build de produção

Antes do deploy, gere os assets do frontend e otimize o Laravel:

```bash
npm run build
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan storage:link
```

Configure o servidor web para apontar para o diretório `public/`, mantenha o arquivo `.env` protegido e configure HTTPS para webhooks, pagamentos e cardápio público.

## Estrutura resumida

```text
app/
  Http/Controllers/    # Controllers web e API
  Models/              # Modelos Eloquent
  Services/            # Regras de negócio e integrações
  Support/             # Permissões e recursos compartilhados
resources/js/
  pages/               # Páginas React/Inertia
routes/
  web.php              # Rotas da interface
  api.php              # API REST
public/images/         # Assets públicos e imagens do sistema
whatsapp-service/      # Serviço Node.js do WhatsApp
menu-import-worker/    # Worker de importação de cardápios
database/
  migrations/          # Estrutura do banco
  seeders/             # Dados iniciais
```