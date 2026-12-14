# Guia do app móvel — autenticação, cupons, Salão, Garçom e Pix

Este documento consolida os contratos que o app móvel deve seguir para autenticação, leitura de permissões, validação de cupons, atendimento do Garçom e geração de cobranças Pix. Todas as rotas abaixo são relativas à URL base da API do ambiente.

## Correção aplicada

O app móvel agora deve chamar a rota genérica da API Sanctum `POST /api/pix`. O caminho não identifica o provedor: a loja pode usar Asaas ou Mercado Pago, conforme a integração ativa.

A rota web antiga `POST /asaas/pix` continua destinada ao painel autenticado por sessão e protegida por CSRF. Por isso, um app nativo que enviava apenas `Authorization: Bearer ...` podia receber erro de token/CSRF (HTTP 419) ou falha de autenticação. A rota nova fica no grupo `/api`, não usa sessão nem validação CSRF e exige autenticação Sanctum por Bearer token e permissão `pdv`.

O endpoint cria uma venda pendente, solicita a cobrança ao provedor Pix ativo da loja e devolve ao app os dados necessários para exibir o QR Code ou copiar e colar o Pix. O orquestrador agora reconhece tanto Asaas quanto Mercado Pago.

## Criar venda e cobrança Pix

**Método e caminho:** `POST /api/pix`

**Cabeçalhos:**

```http
Accept: application/json
Content-Type: application/json
Authorization: Bearer SEU_TOKEN
```

O token é obtido em `POST /api/login`. Não envie token CSRF ou cookie de sessão para esta rota.

**Permissão e condições:**

- Token Sanctum válido e permissão `pdv` habilitada para o usuário/loja.
- Para `channel: "pdv"`, deve haver caixa aberto. O canal `delivery` não exige caixa aberto nesta ação.
- A loja precisa ter uma configuração Pix ativa no Asaas ou Mercado Pago.
- O servidor calcula preços, complementos, descontos/cupom, frete e total a partir dos dados cadastrados; não confie em valores calculados pelo app.

### Corpo da requisição

Campos obrigatórios:

- `channel`: `pdv` ou `delivery`.
- `items`: lista não vazia de produtos.
- `items[].product_id`: ID do produto.
- `items[].quantity`: quantidade inteira maior que zero.

Campos opcionais:

- `customer_id`: ID de cliente pertencente à loja.
- `customer_name` e `customer_cpf`: dados do pagador; CPF pode ser solicitado pelo provedor.
- `discount`, `coupon_code`, `delivery_fee`.
- `delivery_address`, `delivery_neighborhood`, `driver_name`, `notes`.
- `items[].complements`: lista de complementos; cada item contém `id`.

Exemplo:

```json
{
  "channel": "pdv",
  "customer_name": "Cliente",
  "customer_cpf": "12345678909",
  "items": [
    {
      "product_id": 20,
      "quantity": 2,
      "complements": [{ "id": 4 }]
    }
  ]
}
```

### Resposta de sucesso — HTTP 200

```json
{
  "transaction_id": 35,
  "order_id": 110,
  "order_code": "#CP-1111",
  "provider": "asaas",
  "external_payment_id": "pay_...",
  "amount": 25.0,
  "status": "PENDING",
  "qr_code_base64": "BASE64_DA_IMAGEM_DO_QR_CODE",
  "copy_paste": "000201..."
}
```

`qr_code_base64` é o conteúdo Base64 da imagem do QR Code (sem prefixo `data:image/png;base64,`). O app deve decodificá-lo como imagem. `copy_paste` é o Pix Copia e Cola em texto.

A venda fica com status `pending` e `amount_paid` igual a zero até a confirmação do pagamento. Não considere o pagamento concluído somente porque a cobrança foi criada.

## Consultar o pagamento

**Método e caminho:** `GET /api/pix/{transaction}/status`

Envie os mesmos cabeçalhos Bearer. Também exige permissão `pdv`.

Resposta HTTP 200:

```json
{
  "transaction_id": 35,
  "order_id": 110,
  "status": "PENDING",
  "paid_at": null
}
```

Consulte periodicamente para atualizar a interface. O status pode mudar para `PAID`, entre outros estados definidos pelo provedor. A transação precisa estar no escopo da loja autenticada.

## Erros esperados

- `401`: token ausente ou inválido; autentique novamente.
- `403`: usuário sem permissão `pdv`.
- `404`: transação inexistente ou fora da loja.
- `422`: validação, caixa fechado, Pix não configurado, CPF exigido ou regra de negócio; leia `message`, `error`, `requires_customer_cpf` e/ou `errors` na resposta.
- `5xx` ou timeout: o resultado da cobrança pode ser desconhecido. Não reenvie automaticamente a criação, pois a API não oferece chave de idempotência para esta operação. Verifique a venda/transação antes de tentar novamente.

## O que mudou no backend

- Adicionadas as rotas Sanctum para criar cobrança e consultar status em `routes/api.php`; as rotas web legadas não foram removidas.
- O seletor do `PaymentOrchestrator` agora pode resolver configuração ativa de Asaas ou Mercado Pago.
- `OrderService` respeita o status inicial explicitamente informado; com isso, a cobrança Pix PDV não registra a venda como concluída nem cria movimento de caixa antes do pagamento.
- O teste de API móvel valida autenticação/fluxo JSON, retorno de QR e Copia e Cola, e estado pendente da venda.

## Login e permissões do usuário

### Login

**Método e caminho:** `POST /api/login`

```http
Accept: application/json
Content-Type: application/json
```

```json
{
  "usuario": "login-do-usuario",
  "senha": "senha-do-usuario"
}
```

A resposta contém o token Bearer, o usuário, a loja, as permissões efetivas e os indicadores de módulos. O app deve armazenar o token com segurança e enviá-lo nas chamadas protegidas:

```http
Authorization: Bearer SEU_TOKEN
Accept: application/json
```

Exemplo resumido da resposta:

```json
{
  "token": "1|TOKEN_SANCTUM",
  "token_type": "Bearer",
  "usuario": {
    "id": 12,
    "name": "Ana",
    "login": "ana",
    "role": "operator",
    "role_id": 4,
    "is_admin": false,
    "is_active": true
  },
  "loja": {
    "id": 3,
    "plan": {
      "slug": "enterprise",
      "features": ["salao", "cozinha", "garcom"]
    },
    "primary_color": "#7c3aed",
    "background_color": "#f8f7fc",
    "sidebar_color": "#3b1578",
    "accent_color": "#a855f7"
  },
  "permissoes": ["salao", "garcom", "pdv"],
  "modulos": {
    "pdv": true,
    "delivery": false,
    "salao": true,
    "garcom": true,
    "acesso_total": false,
    "permissoes_disponiveis": ["dashboard", "pdv", "salao", "cozinha", "garcom"]
  }
}
```

Os arrays reais podem conter mais permissões e módulos; não codifique a ordem nem a quantidade mostrada no exemplo.

### Atualização das permissões

**Método e caminho:** `GET /api/user`

Use o Bearer token. A resposta retorna novamente `usuario`, `loja`, `permissoes` e `modulos`. Consulte essa rota ao iniciar uma sessão já autenticada e depois que o usuário trocar de loja, perfil ou plano. A interface deve recalcular as opções disponíveis a partir da resposta mais recente.

`permissoes` é a fonte principal para decidir o acesso no app. `modulos` oferece indicadores booleanos para facilitar a navegação, incluindo `garcom`. O backend continua sendo a autoridade: esconder uma opção no app não substitui a autorização da API.

As permissões efetivas seguem estas regras:

- Usuário comum: permissões do perfil intersectadas com os recursos habilitados no plano da loja.
- Administrador (`usuario.is_admin: true`): recebe todos os recursos habilitados no plano; ser administrador não libera um recurso que o plano não possui.
- O recurso do Garçom usa a chave `garcom`, distinta de `salao` e `cozinha`.
- Se as permissões mudarem, faça novo `GET /api/user` e atualize a navegação. Se um recurso continuar ausente, confirme também que o plano o habilita.

### Catálogo completo de permissões

`modulos.permissoes_disponiveis` informa as chaves conhecidas pelo sistema; ele **não** significa que o usuário tenha acesso a todas elas. Para habilitar telas e ações, use somente as chaves presentes em `permissoes`.

| Chave | Nome exibido no painel | Grupo | Área liberada |
|---|---|---|---|
| `dashboard` | Início (Dashboard) | Geral | Painel inicial e indicadores |
| `pdv` | PDV (Frente de Caixa) | Vendas | Vendas no balcão e operações do PDV |
| `caixa` | Fluxo de Caixa | Vendas | Abertura, movimentos e fechamento do caixa |
| `delivery` | Delivery (Pedidos) | Delivery | Pedidos e operação de entrega |
| `salao` | Salão / Mesas / Comandas | Vendas | Mesas, comandas, pedidos e fechamento de conta |
| `cozinha` | Cozinha (KDS) | Vendas | Fila da cozinha e mudanças de preparo |
| `garcom` | Garçom (Entrega de Pedidos) | Vendas | Visualizar pedidos prontos/entregues e marcar pronto como entregue |
| `whatsapp` | WhatsApp Bot | Delivery | Integração e automações do WhatsApp |
| `customers` | Clientes (CRM) | Relacionamento | Clientes, endereços e relacionamento |
| `coupons` | Cupons de Desconto | Relacionamento | Consultar e administrar cupons; validar cupom também é permitido a `pdv` e `delivery` |
| `inventory` | Estoque & Produtos | Catálogo | Produtos, estoque, categorias e complementos |
| `nfe` | Notas Fiscais (NF-e / NFC-e) | Fiscal | Configuração e emissão fiscal |
| `settings.store` | Configurações da Loja | Configurações | Dados e configurações gerais da loja |
| `settings.users` | Usuários e Funções | Configurações | Usuários, perfis e permissões |
| `settings.plans` | Planos e Assinatura | Configurações | Plano e assinatura |

O catálogo completo atual é: `dashboard`, `pdv`, `caixa`, `delivery`, `salao`, `cozinha`, `garcom`, `whatsapp`, `customers`, `coupons`, `inventory`, `nfe`, `settings.store`, `settings.users` e `settings.plans`. O app deve tratar as chaves como identificadores estáveis e os nomes acima como texto para exibição, não inferir permissões pelo nome do perfil ou por `acesso_total`.

## Validar cupom antes de apresentar o desconto

**Método e caminho:** `POST /api/cupons/validar`

Aceita usuário com pelo menos uma destas permissões efetivas: `pdv`, `delivery` ou `coupons`. A permissão `coupons` também permite administrar cupons; `pdv` e `delivery` permitem apenas consultar/validar o código para uma venda.

```http
Authorization: Bearer SEU_TOKEN
Accept: application/json
Content-Type: application/json
```

Corpo:

```json
{
  "code": "PROMO10",
  "subtotal": 100.00,
  "channel": "pdv",
  "customer_id": 25
}
```

Campos:

- `code`: obrigatório; o backend remove espaços das pontas e converte para maiúsculas.
- `subtotal`: obrigatório; subtotal dos produtos antes do desconto, calculado pelo app para a prévia. O servidor recalcula os valores no fechamento da venda.
- `channel`: `pdv` ou `delivery`; se omitido, assume `pdv`.
- `customer_id`: opcional, mas necessário para cupons limitados à primeira compra ou a usos por cliente. Deve pertencer à loja autenticada.

Resposta quando válido — HTTP 200:

```json
{
  "valid": true,
  "coupon": {
    "id": 8,
    "code": "PROMO10",
    "discount_type": "percentage",
    "discount_value": 10
  },
  "discount": 10.00
}
```

Resposta quando a regra de negócio rejeita o cupom — HTTP 422:

```json
{
  "valid": false,
  "message": "O cupom \"PROMO10\" é válido apenas para pedidos via Delivery."
}
```

O backend verifica existência na loja, ativação, início e expiração, canal, limite total de usos, pedido mínimo, primeira compra e limite por cliente. Erros de formato dos campos também retornam HTTP 422, normalmente com `message` e `errors`.

**Importante:** use `discount` somente para mostrar uma prévia. Ao criar a venda, envie o código (`coupon_code`) e os itens; não envie o desconto como valor confiável. O servidor valida o cupom novamente e calcula o total com os preços cadastrados. Um cupom pode deixar de ser válido entre a prévia e a confirmação.

## Garçom no app móvel

### Opção e comportamento da tela

A opção deve aparecer dentro do grupo **Salão** como **Pedidos para Entregar** quando `permissoes` contiver `garcom` (ou `modulos.garcom` for `true`). A rota correspondente no painel web é `/garcom`; no app móvel, implemente uma tela nativa equivalente consumindo as APIs abaixo.

A tela do Garçom é separada da Cozinha:

- Mostrar duas listas ou abas: pedidos **Prontos** e **Entregues**.
- Em cada cartão, exibir mesa/comanda, rodada do pedido, horário/tempo desde que ficou pronto, itens, quantidades, complementos, observações e garçom atribuído quando houver.
- Na lista **Prontos**, oferecer somente a ação **Marcar entregue**. Não permitir ao Garçom iniciar ou alterar o preparo: pedidos `queued` e `preparing` continuam sob controle da Cozinha.
- Na lista **Entregues**, mostrar o estado final sem ação de preparo.
- Atualizar a fila periodicamente (o painel web usa intervalo de 8 segundos); oferecer também atualização manual.
- Reproduzir o padrão visual do KDS: cartões claros, estados bem contrastados, animações curtas de entrada/saída e respeito à preferência de movimento reduzido do dispositivo.

O Garçom vê comandas atribuídas a ele e comandas abertas sem garçom. Não deve receber pedidos atribuídos a outro Garçom. A primeira ação válida numa comanda sem responsável, como entregar um pedido ou gerar o Pix, atribui a comanda ao usuário autenticado. O envio de uma rodada adicional e a alteração de pessoas da comanda também atribuem o usuário que realizou a ação quando ainda não existe Garçom.

### Listar pedidos prontos ou entregues

**Método e caminho:** `GET /api/garcom/pedidos`

Permissão: `garcom`.

Parâmetro opcional `status`:

- `ready`: prontos (padrão).
- `served`: entregues recentemente.
- `all`: combina os dois estados.

Exemplo: `GET /api/garcom/pedidos?status=all`.

A resposta contém `pedidos` e `gorjeta_hoje`. Cada pedido contém `id`, `sequence`, `status`, horários, `table_session` (incluindo mesa, comanda e Garçom quando atribuído) e `items`. Para um Garçom comum, a lista de **Entregues** inclui somente pedidos entregues hoje em comandas ainda ativas (`open` ou `settling`) atribuídas ao usuário autenticado. Pedidos de outros dias, comandas fechadas/canceladas e comandas de outro Garçom não aparecem. A lista de **Prontos** inclui comandas ativas do usuário ou ainda sem Garçom.

`gorjeta_hoje` é a soma numérica das gorjetas registradas para o Garçom autenticado no dia atual, no fuso horário da loja/aplicação. O painel web apresenta o mesmo valor como “Gorjetas hoje”.

#### Visão administrativa

Administrador com acesso ao módulo `garcom` pode consultar tickets de todos os garçons e comandas, incluindo entregas de comandas já fechadas, filtrando pela data escolhida. Parâmetros opcionais:

- `date=AAAA-MM-DD`: dia do relatório (padrão: hoje).
- `waiter_id`: ID do usuário responsável pela comanda.
- `table_id`: ID da mesa.
- `status`: `ready`, `served` ou `all`.

Exemplo: `GET /api/garcom/pedidos?status=all&date=2026-12-11&waiter_id=12&table_id=4`.

Para administrador, `gorjeta_hoje` é o total da equipe para a data filtrada e `gorjetas_por_garcom` contém uma lista de `{ "id", "name", "tips" }`, inclusive garçons sem gorjetas nesse dia. A resposta também inclui `filtros` aplicados e `mesas` disponíveis para montar os seletores. O painel `/garcom` oferece os mesmos filtros por data, mesa e garçom, e exibe o valor de gorjeta de cada um. A autorização continua sendo verificada pelo backend; os filtros não permitem consultar dados de outra loja.

### Marcar pedido pronto como entregue

**Método e caminho:** `PATCH /api/garcom/pedidos/{id}/entregar`

Permissão: `garcom`. Corpo vazio. Exemplo de sucesso:

```json
{
  "message": "Pedido marcado como entregue.",
  "pedido": {
    "id": 91,
    "status": "served",
    "served_at": "2026-12-11T14:35:00-03:00"
  }
}
```

O servidor só aceita a transição de `ready` para `served`, registra a entrega dos itens e atribui ao usuário a comanda sem Garçom. Uma tentativa sobre pedido ainda em preparo retorna HTTP 422; uma comanda atribuída a outro usuário é recusada.

### Criar Pix para uma comanda do Salão

**Método e caminho:** `POST /api/garcom/sessoes/{id}/pix`

Permissão: `garcom`. A loja precisa ter Asaas ou Mercado Pago ativo. O corpo pode ser vazio; se o provedor exigir CPF, envie:

```json
{
  "customer_cpf": "12345678909"
}
```

O servidor calcula o saldo com base nos itens registrados na comanda. Não envie preço ou total. A resposta traz `transaction_id`, `session_id`, `order_id`, `order_code`, `provider`, `amount`, `status`, `qr_code_base64` e `copy_paste`, no mesmo formato descrito na seção de Pix acima.

Chamadas repetidas enquanto houver cobrança pendente reutilizam a cobrança existente. Não crie outro QR nem considere o pagamento concluído antes da confirmação do provedor. Se o Pix for confirmado enquanto ainda houver itens em preparo, a comanda permanece em fechamento (`settling`) para que o Garçom entregue os itens restantes; o sistema a encerra após a última entrega.

Se o cliente decidir pagar por outra forma depois que o QR Pix automático foi gerado, o app pode enviar o método escolhido normalmente para `POST /api/mesas/sessoes/{id}/fechar`. Antes de fechar, o servidor tenta cancelar no Asaas ou Mercado Pago todas as cobranças Pix ainda pendentes daquela comanda. Só registra a nova forma de pagamento depois da confirmação do cancelamento pelo provedor; o pedido e a transação Pix anteriores ficam cancelados, e webhooks atrasados não os reativam. Se o provedor não confirmar o cancelamento (por exemplo, porque o pagamento já foi recebido ou houve timeout), a API retorna `422` e não fecha a comanda: consulte o estado da cobrança antes de tentar outra forma para evitar cobrança em duplicidade.

### Consultar o Pix da comanda

**Método e caminho:** `GET /api/garcom/pix/{id}/status`

Permissão: `garcom`. O `{id}` é o `transaction_id` retornado na criação. A API confere a loja e o vínculo do Garçom com a comanda e responde com `transaction_id`, `session_id`, `order_id`, `status`, `paid_at` e `session_status`.

## Cores e identidade visual do painel Laravel

Para a tela móvel acompanhar o menu e o painel atuais, use os tokens definidos em [resources/css/app.css](resources/css/app.css). A paleta global do painel é:

| Token | Valor atual | Uso no app |
|---|---|---|
| `--brand-primary` | `#7c3aed` | Ações principais, seleção ativa e foco |
| `--brand-primary-hover` | `#6d28d9` | Estado pressionado/hover de ação principal |
| `--brand-sidebar` | `#3b1578` | Fundo profundo da navegação lateral |
| `--brand-topbar` | `#4c1d95` | Topo/gradiente do painel |
| `--brand-accent` | `#a855f7` | Destaques e elementos de apoio |
| `--app-background` | `#f8f7fc` | Fundo geral claro |
| `--app-surface` | `#ffffff` | Cartões e superfícies |
| `--app-border` | `#ebe5f5` | Bordas suaves |

Estados também devem ter significado consistente, não depender só da cor: verde para sucesso/entregue, âmbar para atenção/aguardando e vermelho para erro/exclusão. Use texto ou ícone junto com a cor e garanta contraste e acessibilidade.

O login e `GET /api/user` também retornam `loja.primary_color`, `loja.background_color`, `loja.sidebar_color` e `loja.accent_color`. No painel web atual, a navegação usa os tokens globais acima; os campos da loja são dados de identidade disponíveis para o app, mas não substituem a paleta global do menu no CSS atual. Para paridade visual imediata, use os valores da tabela. Se o painel passar a aplicar cores personalizadas por loja, o app deve acompanhar essa mesma regra e usar os campos não nulos da resposta, mantendo os valores da tabela como fallback.

## Menu do Garçom não aparece para administrador?

O item já está implementado no grupo **Salão** e é mostrado quando a permissão efetiva `garcom` está presente. Ser administrador não ignora os recursos do plano: o administrador recebe todas as permissões habilitadas no plano da loja. A migração que adiciona `garcom` aos planos que já oferecem Salão/Cozinha estava pendente e foi aplicada nesta atualização. Atualize/reabra a sessão do painel e faça `GET /api/user` no app para carregar a permissão atualizada.

Se ainda não aparecer, confira em `GET /api/user` se `permissoes` contém `garcom`, se `modulos.garcom` é `true` e se `loja.plan.features` contém `garcom`. A atribuição do usuário ao perfil **Garçom** é independente da permissão de administrar mesas e da permissão da Cozinha.
