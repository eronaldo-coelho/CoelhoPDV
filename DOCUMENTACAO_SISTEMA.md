# Documentação Completa do Sistema — CoelhoPDV

Este documento descreve toda a arquitetura, stack tecnológica, módulos, rotas, serviços e funcionalidades já implementadas no **CoelhoPDV**.

---

## 1. Visão Geral e Stack Tecnológica

O **CoelhoPDV** é uma plataforma SaaS multi-loja (multi-tenant) voltada para gestão comercial de restaurantes, lanchonetes, pizzarias, mercados e varejo em geral, reunindo PDV, Caixa, Delivery, Estoque, CRM, Cupons, WhatsApp Bot, Pagamentos Pix e Emissão Fiscal (NF-e / NFC-e).

### Backend
- **PHP**: `^8.3`
- **Framework**: Laravel `^13.17`
- **Bridge SPA**: Inertia.js (`inertiajs/inertia-laravel ^3.8`)
- **Autenticação API**: Laravel Sanctum (`laravel/sanctum ^4.5`)
- **PDF**: `barryvdh/laravel-dompdf ^3.1` (impressão de pedidos/cupons)
- **Fiscal (NF-e / NFC-e)**: `nfephp-org/sped-nfe ^5.2` e `nfephp-org/sped-da ^1.1`

### Frontend
- **React**: `^19.3.1` com **TypeScript** (`^7.0.2`)
- **Inertia React**: `@inertiajs/react ^3.11.0`
- **Estilização**: Tailwind CSS v4 (`@tailwindcss/vite ^4.0.0`)
- **Build**: Vite (`^8.0.0`)
- **Ícones e Animações**: `lucide-react` e `framer-motion`

---

## 2. Arquitetura Multi-Loja, Planos e Permissões

### Isolamento Multi-Tenant (`Store`)
- Cada estabelecimento é representado pelo model `App\Models\Store`.
- Os registros operacionais (usuários, produtos, categorias, complementos, clientes, pedidos, caixas, cupons, configurações fiscais/pagamento, etc.) são isolados por `store_id`.

### Planos (`App\Models\Plan`)
Os planos controlam quais módulos estão habilitados para a loja e o limite de usuários (`max_users`), conforme definido em `DatabaseSeeder`:
1. **Básico** (`basico` — R$ 49,90, até 2 usuários): `dashboard`, `pdv`, `caixa`, `inventory`, `customers`, `coupons`, `settings.store`, `settings.plans`.
2. **Profissional** (`profissional` — R$ 99,90, até 10 usuários): inclui tudo do Básico + `delivery`, `whatsapp`, `settings.users`.
3. **Enterprise** (`enterprise` — R$ 179,90, usuários ilimitados): todas as permissões liberadas (incluindo `nfe`).

### Funções e Permissões (`App\Models\Role` e `App\Support\Permissions`)
O acesso às rotas autenticadas é protegido pelo middleware `permission:<chave>` (`App\Http\Middleware\CheckPermission`).

Chaves de permissão disponíveis em `Permissions::ALL`:
- **Geral**: `dashboard` (Início / Dashboard)
- **Vendas**: `pdv` (Frente de Caixa), `caixa` (Fluxo de Caixa)
- **Delivery**: `delivery` (Pedidos Delivery), `whatsapp` (WhatsApp Bot)
- **Relacionamento**: `customers` (Clientes / CRM), `coupons` (Cupons de Desconto)
- **Catálogo**: `inventory` (Estoque & Produtos)
- **Fiscal**: `nfe` (Notas Fiscais NF-e / NFC-e)
- **Configurações**: `settings.store` (Configurações da Loja), `settings.users` (Usuários e Funções), `settings.plans` (Planos e Assinatura)

---

## 3. Site Institucional e Páginas Públicas

Controlado por `PublicPageController` e `SitemapController`:
- **Landing Page** (`/`) — redireciona para o Dashboard se o usuário estiver autenticado.
- **Institucional**: `/quem-somos`, `/planos`, `/contato`, `/termos-de-uso`, `/privacidade`.
- **Funcionalidades**: `/funcionalidades` e páginas dedicadas (`/pdv-e-caixa`, `/delivery-e-frete`, `/whatsapp-ia`, `/estoque-e-crm`, `/emissao-nfce`).
- **Segmentos**: `/segmentos` e páginas por nicho (`/restaurantes-e-lanchonetes`, `/pizzarias-e-delivery`, `/mercados-e-mercearias`, `/lojas-e-varejo`).
- **SEO**: `/sitemap.xml` gerado dinamicamente.
- **Telas React**: `resources/js/pages/Public/` (`Home.tsx`, `About.tsx`, `Contact.tsx`, `Plans.tsx`).

---

## 4. Autenticação e Cadastro

Controlado por `AuthController`:
- **Login** (`GET/POST /login`): autenticação de usuários com registro em `LoginLog`.
- **Cadastro de Loja** (`GET/POST /cadastro`): onboarding de nova loja + usuário administrador.
- **Logout** (`POST /logout`).
- **Telas React**: `resources/js/pages/Auth/Login.tsx` e `RegisterStore.tsx`.

---

## 5. Módulos Internos do Sistema

### 5.1 Dashboard (`dashboard`)
- **Controller**: `DashboardController` (`/dashboard`)
- **Tela**: `resources/js/pages/Dashboard.tsx`
- **Funcionalidades**: Visão geral de vendas, indicadores do negócio e atalhos operacionais.

### 5.2 PDV — Frente de Caixa (`pdv`)
- **Controller**: `PosController` (`GET /pdv`, `POST /pdv/orders`) e `OrderPdfController` (`GET /orders/{order}/pdf`)
- **Service**: `OrderService`
- **Models**: `Order`, `OrderItem`
- **Tela e Componentes**: `resources/js/pages/Pos/Index.tsx`, `ProductComplementsModal.tsx`, `OrderPrintModal.tsx`, `CouponInput.tsx`, `PixPaymentModal.tsx`
- **Funcionalidades**:
  - Catálogo rápido de produtos por categoria e busca/código de barras.
  - Seleção de adicionais/complementos por produto.
  - Vínculo opcional com cliente, aplicação de cupom de desconto, formas de pagamento (dinheiro com troco, cartão, Pix).
  - Registro do pedido com baixa automática de estoque (quando `track_stock` ativo) e lançamento no caixa aberto.
  - Ao finalizar a venda, abre a modal de **impressão de comprovante / emissão de NFC-e** (`OrderPrintModal`).

### 5.3 Fluxo de Caixa (`caixa`)
- **Controller**: `CashRegisterController` (`GET /caixa`, `POST /caixa/abrir`, `POST /caixa/movimento`, `POST /caixa/fechar`)
- **Models**: `CashRegister`, `CashMovement`
- **Tela**: `resources/js/pages/CashRegister/Index.tsx`
- **Funcionalidades**:
  - Abertura de caixa com saldo inicial.
  - Lançamentos manuais de suprimento e sangria.
  - Consolidação de vendas por forma de pagamento e fechamento de caixa com conferência de valores.

### 5.4 Delivery e Áreas de Entrega (`delivery`)
- **Controller**: `DeliveryController`
  - `GET /delivery` — painel de pedidos delivery
  - `GET /delivery/pending-check` — polling de novos pedidos pendentes
  - `GET /delivery/novo` e `POST /delivery/orders` — criação manual de pedido delivery
  - `GET/POST /delivery/area` — configuração de área de entrega e taxas por bairro
  - `PATCH /delivery/orders/{order}/status` — transição de status (com suporte a motivo de cancelamento)
- **Telas e Componentes**: `resources/js/pages/Delivery/Index.tsx`, `Create.tsx`, `Area.tsx`, `DeliveryNotificationModal.tsx`
- **Funcionalidades**:
  - Notificação em tempo real (com alerta sonoro configurável na loja) para novos pedidos pendentes, permitindo aprovar ou recusar diretamente pela modal global.
  - Fluxo de status até entrega/cancelamento, impressão de pedido e emissão fiscal.

### 5.5 Estoque, Produtos, Categorias e Complementos (`inventory`)
- **Controllers**: `InventoryController`, `ComplementGroupController`, `ProductDescriptionController`
- **Service de IA**: `GroqProductDescriptionService` (`POST/GET /estoque/products/improve-description`, com `throttle:10,1`)
- **Models**: `Product`, `Category`, `ComplementGroup`, `Complement`, `StockMovement`, `ProductTax`
- **Telas e Componentes**: `resources/js/pages/Inventory/` (`Index.tsx`, `CreateProduct.tsx`, `EditProduct.tsx`, `CreateCategory.tsx`, `EditCategory.tsx`, `Complements.tsx`, `CreateComplementGroup.tsx`, `EditComplementGroup.tsx`), `ProductTaxFields.tsx`, `ProductDescriptionAssistant.tsx`, `ProductComplementsAndChannelSection.tsx`
- **Funcionalidades**:
  - CRUD completo de produtos (código de barras, preço, custo, estoque mínimo, controle de estoque, disponibilidade por canal, dados fiscais NCM/CEST/CFOP/CSOSN/alíquotas).
  - Ajuste manual de estoque com histórico em `StockMovement` e exclusão em lote.
  - CRUD de categorias e exclusão em lote.
  - Grupos de complementos/adicionais (mínimo/máximo, obrigatório/opcional) vinculados aos produtos.
  - Assistente de IA (Groq) para gerar/melhorar descrições comerciais de produtos.

### 5.6 Clientes (CRM) e Recuperação (`customers`)
- **Controllers**: `CustomerController`, `CustomerAddressController`, `CustomerRecoveryController`
- **Models**: `Customer`, `CustomerAddress`, `CrmRecoveryLog`
- **Telas**: `resources/js/pages/Crm/` (`Index.tsx`, `Create.tsx`, `Edit.tsx`, `Show.tsx`, `Recovery.tsx`)
- **Funcionalidades**:
  - Cadastro de clientes com histórico de pedidos, última compra e total gasto.
  - Múltiplos endereços por cliente com definição de endereço principal.
  - Módulo de **Recuperação de Clientes** (`/crm/recuperacao`) com envio de mensagens e registro em `CrmRecoveryLog`.

### 5.7 Cupons de Desconto (`coupons`)
- **Controller**: `CouponController` (`GET /cupons`, CRUD, `PATCH /cupons/{coupon}/toggle`, `POST /cupons/validar`)
- **Service**: `CouponService`
- **Models**: `Coupon`, `CouponRedemption`
- **Telas**: `resources/js/pages/Coupons/Index.tsx`, `Form.tsx`
- **Funcionalidades**:
  - Criação de cupons (percentual ou valor fixo), ativação/desativação rápida, validação em tempo real no PDV/Delivery e histórico de uso (`CouponRedemption`).

### 5.8 WhatsApp e Bot de Atendimento (`whatsapp`)
- **Controller**: `WhatsAppController` (`/whatsapp`, `/whatsapp/status`, `/whatsapp/refresh-qr`, `/whatsapp/disconnect`, `/whatsapp/bot`, `/whatsapp/webhook`)
- **Services**: `WhatsAppService`, `WhatsAppBotService`
- **Telas**: `resources/js/pages/WhatsApp/Connection.tsx`, `Bot.tsx`
- **Funcionalidades**:
  - Conexão da instância WhatsApp via QR Code, monitoramento de status e desconexão.
  - Configuração do bot de atendimento automático e recepção de mensagens via webhook sem CSRF.

### 5.9 Fiscal — NF-e / NFC-e (`nfe`)
- **Controller**: `NfeController` (`/configuracoes/fiscal`, `POST /pdv/orders/{order}/nfe/emitir`, `GET /pdv/orders/{order}/nfe`, `GET /nfe/{nfe}/pdf`)
- **Service**: `NfeService` (baseado em `nfephp-org/sped-nfe` e `sped-da`)
- **Models**: `StoreFiscalConfig`, `NfeDocument`
- **Telas**: `resources/js/pages/Settings/Fiscal.tsx`, `resources/js/pages/Nfe/Documentos.tsx`
- **Funcionalidades**:
  - Configuração fiscal da loja (CNPJ, IE, CRT, UF, código do município, endereço do emitente, certificado digital A1, ambiente homologação/produção, CSC/token NFC-e e alíquotas padrão).
  - Emissão de NFC-e/NF-e a partir dos pedidos e download do DANFE/DANFCE em PDF.

### 5.10 Pagamentos Pix Automático (Asaas e Mercado Pago)
- **Controllers**: `AsaasPaymentController`, `AsaasWebhookController`, `MercadoPagoOAuthController`, `MercadoPagoWebhookController`
- **Services**: `AsaasService` e `App\Services\Payments\` (`PaymentOrchestrator`, `PixGatewayInterface`, `PixChargeDTO`, `AsaasPixAdapter`, `MercadoPagoPixAdapter`)
- **Models**: `StorePaymentConfig`, `PaymentTransaction`
- **Componentes**: `AsaasConfigCard.tsx`, `PixPaymentModal.tsx`
- **Funcionalidades**:
  - Onboarding de subconta Asaas ou conexão de conta existente; conexão OAuth 2.0 com Mercado Pago.
  - Geração de cobrança Pix com QR Code, polling de status (`/asaas/pix/{transaction}/status`) e confirmação automática via webhooks (`/asaas/webhook`, `/api/webhook/asaas`, `/mercadopago/webhook`).

### 5.11 Configurações da Loja, Usuários e Planos
- **Controllers**: `StoreSettingsController`, `UserManagementController`, `PlanController`
- **Telas**: `resources/js/pages/Settings/` (`Store.tsx`, `Users.tsx`, `RoleForm.tsx`, `Plans.tsx`)
- **Funcionalidades**:
  - Dados da loja, som de notificação de delivery e configurações de pagamento.
  - Gestão de usuários da loja e funções personalizadas com permissões granulares.
  - Visualização e troca de plano da loja.

---

## 6. API REST (App Mobile / Coletor)

Definida em `routes/api.php` com autenticação via **Sanctum**:
- `POST /api/login` — autenticação e emissão de token (`AuthApiController`)
- `POST /api/logout`, `GET /api/user` — gestão da sessão do app
- `POST /api/produtos/sync`, `GET /api/produtos/sync` — sincronização de catálogo (`ProductApiController`)
- `GET /api/produtos/{barcode}` — consulta de produto por código de barras
- `PATCH /api/produtos/{barcode}/estoque` — atualização rápida de estoque por código de barras

---

## 7. Experiência Global de Interface (`AppLayout`)

- **Navegação e Atalhos**: Busca rápida global (`Ctrl+K` / `Cmd+K`), atalho `F2` para abrir PDV e `F4` para Novo Delivery, sidebar recolhível com badges em tempo real (`activeDeliveries` e `lowStock`).
- **Modais Globais**:
  - `DeliveryNotificationModal`: alerta de novos pedidos delivery pendentes.
  - `SuccessSavedModal`: confirmação visual de salvamento (fechamento automático em 3s; suprimida quando há `lastOrder` para não sobrepor a modal fiscal/impressão).
  - Toast de erros de validação/sessão.
