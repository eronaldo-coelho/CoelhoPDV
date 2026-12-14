import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fetchHtml } from './downloader.js';
import { sanitizeHtml, splitHtml } from './html.js';
import { processImages } from './images.js';
import { parseStructuredOutput, prefixRecordRefs, toImportPayload } from './parser.js';
import { extractChunk } from './groq.js';
import { fetchMenuDinoCatalog, isMenuDinoUrl } from './menudino.js';

const POLL_INTERVAL_MS = 2_000;
let stopping = false;

for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => { stopping = true; });
}

function workerConfig() {
    const apiUrl = process.env.MENU_IMPORT_API_URL;
    const token = process.env.MENU_IMPORT_WORKER_TOKEN;
    if (!apiUrl || !token) throw new Error('Configure MENU_IMPORT_API_URL e MENU_IMPORT_WORKER_TOKEN.');
    return { apiUrl: apiUrl.replace(/\/$/, ''), token };
}

async function apiRequest(config, route, { method = 'GET', body, timeoutMs = 15_000 } = {}) {
    const headers = { 'X-Menu-Worker-Token': config.token, Accept: 'application/json' };
    if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${config.apiUrl}${route}`, {
        method,
        headers,
        body: body && !(body instanceof FormData) ? JSON.stringify(body) : body,
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
        const details = (await response.text()).slice(0, 500);
        throw new Error(`API do CoelhoPDV respondeu HTTP ${response.status}: ${details}`);
    }
    return response.status === 204 ? {} : response.json();
}

async function updateProgress(config, job, stage, message, status = 'processing', error = null) {
    return apiRequest(config, `/${job.id}/progress`, {
        method: 'PATCH',
        body: { stage, message, status, error },
    });
}

async function processJob(config, job) {
    const tempDirectory = await mkdtemp(path.join(os.tmpdir(), 'coelhopdv-menu-import-'));
    const warnings = [];
    const sourcePath = path.join(tempDirectory, 'source.html');

    try {
        await updateProgress(config, job, 'fetching', 'Acessando a página informada com validação de segurança.');
        const { baseUrl } = await fetchHtml(job.url, sourcePath);
        const originalHtml = await readFile(sourcePath, 'utf8');
        let catalog;

        if (isMenuDinoUrl(baseUrl)) {
            await updateProgress(config, job, 'extracting', 'Lendo produtos, categorias e fotos do catálogo público MenuDino.');
            catalog = await fetchMenuDinoCatalog({
                html: originalHtml,
                baseUrl,
                onProgress: ({ current, total, category }) => updateProgress(
                    config,
                    job,
                    'extracting',
                    `Lendo categoria ${current}/${total}: ${category}.`,
                ),
            });
        } else {
            const sanitizedHtml = sanitizeHtml(originalHtml);
            if (!sanitizedHtml) throw new Error('Não encontramos conteúdo legível nessa página.');

            const chunks = splitHtml(sanitizedHtml);
            if (chunks.length > 60) throw new Error('Este cardápio é muito extenso para processar com segurança; reduza o conteúdo da página e tente novamente.');
            await updateProgress(config, job, 'extracting', `Obtendo produtos e complementos (${chunks.length} parte(s)).`);
            const outputParts = [];
            let partNumber = 0;
            const extractPart = async (html) => {
                if (partNumber >= 120) throw new Error('O cardápio exige mais partes do que o limite seguro de processamento.');
                try {
                    const output = await extractChunk({ html, baseUrl, includeComplements: job.include_complements });
                    outputParts.push(prefixRecordRefs(output, ++partNumber));
                } catch (error) {
                    if (error.code !== 'GROQ_OUTPUT_TRUNCATED' || html.length <= 2_000) throw error;
                    const smallerParts = splitHtml(html, Math.floor(html.length / 2));
                    if (smallerParts.length < 2) throw error;
                    for (const smallerPart of smallerParts) await extractPart(smallerPart);
                }
            };

            for (const [index, html] of chunks.entries()) {
                await updateProgress(config, job, 'extracting', `Obtendo produtos e complementos (${index + 1}/${chunks.length}).`);
                await extractPart(html);
            }

            catalog = parseStructuredOutput(outputParts.join('\n'), baseUrl, job.include_complements);
        }

        warnings.push(...catalog.warnings);
        if (catalog.products.length === 0) throw new Error('Não foi possível identificar produtos com nome e preço nessa página.');

        await updateProgress(config, job, 'images', 'Baixando e otimizando fotos de produtos e complementos.');
        const images = await processImages({
            catalog,
            job: { ...job, url: baseUrl },
            tempDirectory,
            apiRequest: (route, options) => apiRequest(config, route, options),
            onWarning: (warning) => warnings.push(warning),
            onHeartbeat: () => updateProgress(config, job, 'images', 'Baixando e otimizando fotos de produtos e complementos.'),
        });

        await updateProgress(config, job, 'saving', 'Salvando produtos, categorias, complementos e fotos.');
        const result = await apiRequest(config, `/${job.id}/complete`, {
            method: 'POST',
            body: { catalog: toImportPayload(catalog) },
            timeoutMs: 120_000,
        });
        console.info(`[menu-import] Job ${job.id} concluído: ${result.summary.products} produto(s), ${images.total} imagem(ns) processada(s), ${warnings.length} aviso(s).`);
        if (warnings.length) console.warn(`[menu-import] Job ${job.id} avisos: ${warnings.slice(0, 20).join(' | ')}`);
    } catch (error) {
        console.error(`[menu-import] Job ${job.id} falhou:`, error.message);
        try {
            await updateProgress(config, job, 'fetching', 'A importação não pôde ser concluída.', 'failed', error.message.slice(0, 2000));
        } catch (reportError) {
            console.error(`[menu-import] Não foi possível atualizar o erro do job ${job.id}:`, reportError.message);
        }
    } finally {
        await rm(tempDirectory, { recursive: true, force: true }).catch((error) => {
            console.error(`[menu-import] Falha ao remover temporários do job ${job.id}:`, error.message);
        });
    }
}

export async function startWorker() {
    const config = workerConfig();
    console.info('[menu-import] Worker iniciado com concorrência 1; imagens limitadas a 2 downloads simultâneos.');

    while (!stopping) {
        try {
            const { job } = await apiRequest(config, '/claim');
            if (job) {
                await processJob(config, job);
            } else {
                await delay(POLL_INTERVAL_MS);
            }
        } catch (error) {
            console.error('[menu-import] Erro ao consultar fila:', error.message);
            await delay(Math.max(POLL_INTERVAL_MS, 5_000));
        }
    }
    console.info('[menu-import] Worker encerrado com segurança.');
}