# Worker de importação de cardápios

Serviço Node separado do processo web. A fila persistente usa a tabela `menu_import_jobs` do Laravel e o worker consulta/assume um único job por vez. Configure somente uma instância. Cada processo usa `--max-old-space-size=512`, o Sharp mantém cache desativado e uma thread, e downloads de fotos ficam limitados a dois simultâneos.

## Configuração

1. Aplique as migrations do Laravel com `php artisan migrate --force`.
2. Gere um segredo aleatório longo e configure o mesmo valor no `.env` Laravel (`MENU_IMPORT_WORKER_TOKEN`) e no arquivo de ambiente privado do serviço (`MENU_IMPORT_WORKER_TOKEN`). Não grave o segredo neste diretório nem no repositório.
3. Configure `GROQ_API_KEY` e opcionalmente `GROQ_MODEL` no ambiente do worker.
4. Configure `MENU_IMPORT_API_URL=https://SEU_HOST/api/internal/menu-import` no ambiente do worker.
5. Instale as dependências travadas deste diretório com `npm ci`; execute os testes do parser com `npm test`.
6. Configure `MENU_IMPORT_API_URL` com a origem HTTPS do host que serve o Laravel, terminando em `/api/internal/menu-import` (o instalador usa `APP_URL` como padrão). Execute `sudo php menu-import-worker/install-service.php` na raiz do projeto. O instalador gera um token aleatório se necessário, não o imprime, o grava no `.env` Laravel e no arquivo privado `/etc/coelhopdv/menu-import-worker.env` (modo `0600`), usa a chave Groq já configurada no Laravel, instala a unidade e a habilita no boot.

Depois de preencher o arquivo privado de ambiente e instalar a unidade:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now coelhopdv-menu-import-worker
sudo systemctl status coelhopdv-menu-import-worker
```

Exemplo de variáveis do worker (valores secretos devem ser preenchidos diretamente no servidor):

```ini
MENU_IMPORT_API_URL=https://SEU_HOST/api/internal/menu-import
MENU_IMPORT_WORKER_TOKEN=SEGREDO_IGUAL_AO_CONFIGURADO_NO_LARAVEL
GROQ_API_KEY=CHAVE_GROQ
GROQ_MODEL=llama-3.1-8b-instant
```

O arquivo systemd limita o serviço a `MemoryMax=768M` e `CPUQuota=80%`. A configuração não inicia navegador headless: busca HTML com timeout e limite de 5 MB. Se a origem depender de JavaScript, o worker informa a falha sem abrir Chromium ou sobrecarregar o VPS.

## Fluxo e segurança

- HTML é reduzido com Cheerio, removendo scripts, estilos, SVGs, comentários e atributos não necessários, preservando texto e referências de imagem.
- A extração usa Groq em partes de até 12 mil caracteres, `temperature: 0` e linhas delimitadas por `|`; não usa `response_format` nem solicita JSON ao modelo.
- O parser ignora linhas malformadas, valida preços e recompõe categorias, produtos, múltiplas fotos, grupos e opções.
- URLs de páginas, redirects e fotos são limitadas a HTTP/HTTPS, portas padrão e DNS/IPs públicos. Fotos são transmitidas para arquivos temporários com timeout e limite de 4 MB, convertidas para WebP e enviadas ao storage Laravel. Falhas individuais de foto viram avisos e não cancelam a importação.
- Cada diretório temporário é removido em `finally`; o Laravel promove as imagens válidas ao disco `public` e relaciona os caminhos a produtos/opções.