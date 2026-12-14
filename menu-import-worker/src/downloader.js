import http from 'node:http';
import https from 'node:https';
import { createWriteStream } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import path from 'node:path';
import sharp from 'sharp';
import { resolvePublicHost, validatePublicUrl } from './ssrf.js';

sharp.cache(false);
sharp.concurrency(1);

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15_000;
const REDIRECT_LIMIT = 4;

function requestOnce(url, addresses) {
    return new Promise((resolve, reject) => {
        const requester = url.protocol === 'https:' ? https : http;
        const pinnedLookup = (_hostname, options, callback) => {
            const picked = addresses[0];
            if (options?.all) callback(null, addresses);
            else callback(null, picked.address, picked.family);
        };
        const request = requester.get(url, {
            headers: { 'User-Agent': 'CoelhoPDV-MenuImporter/1.0', Accept: 'text/html,application/json,image/avif,image/webp,image/png,image/jpeg' },
            lookup: pinnedLookup,
            timeout: REQUEST_TIMEOUT_MS,
            maxHeaderSize: 16 * 1024,
        }, resolve);
        request.on('timeout', () => request.destroy(new Error('Tempo limite da conexão excedido.')));
        request.on('error', reject);
    });
}

async function openSafeResponse(inputUrl, baseUrl = undefined) {
    let url = validatePublicUrl(inputUrl, baseUrl);
    for (let redirects = 0; redirects <= REDIRECT_LIMIT; redirects++) {
        const addresses = await resolvePublicHost(url.hostname);
        const response = await requestOnce(url, addresses);
        if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
            const location = response.headers.location;
            response.resume();
            if (!location || redirects === REDIRECT_LIMIT) throw new Error('Redirecionamento demais ou inválido.');
            url = validatePublicUrl(location, url.href);
            continue;
        }
        if (response.statusCode < 200 || response.statusCode >= 300) {
            response.resume();
            if (response.statusCode === 403) {
                throw new Error(`O site de origem ${url.hostname} recusou a leitura automatizada (HTTP 403). Use um endereço público autorizado ou o cardápio próprio da loja.`);
            }
            throw new Error(`O site de origem ${url.hostname} respondeu HTTP ${response.statusCode}.`);
        }
        return { response, url };
    }
    throw new Error('Não foi possível acessar a URL pública.');
}

export async function fetchHtml(url, destination) {
    const { response, url: finalUrl } = await openSafeResponse(url);
    const contentType = String(response.headers['content-type'] ?? '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        response.resume();
        throw new Error('A URL informada não retornou uma página HTML.');
    }

    const declaredLength = Number(response.headers['content-length'] ?? 0);
    if (declaredLength > 5 * 1024 * 1024) {
        response.resume();
        throw new Error('A página é grande demais para importar com segurança.');
    }

    let received = 0;
    const limit = new Transform({
        transform(chunk, _encoding, callback) {
            received += chunk.length;
            callback(received > 5 * 1024 * 1024 ? new Error('A página excede o limite de 5 MB.') : null, chunk);
        },
    });
    await pipeline(response, limit, createWriteStream(destination, { flags: 'wx' }));
    return { html: await (await import('node:fs/promises')).readFile(destination, 'utf8'), baseUrl: finalUrl.href };
}

export async function fetchPublicJson(inputUrl, baseUrl) {
    const { response } = await openSafeResponse(inputUrl, baseUrl);
    const contentType = String(response.headers['content-type'] ?? '').toLowerCase();
    if (!contentType.includes('application/json')) {
        response.resume();
        throw new Error('A origem do cardápio não retornou dados JSON válidos.');
    }

    const declaredLength = Number(response.headers['content-length'] ?? 0);
    if (declaredLength > 5 * 1024 * 1024) {
        response.resume();
        throw new Error('A resposta do catálogo excede o limite de 5 MB.');
    }

    const chunks = [];
    let received = 0;
    for await (const chunk of response) {
        received += chunk.length;
        if (received > 5 * 1024 * 1024) {
            throw new Error('A resposta do catálogo excede o limite de 5 MB.');
        }
        chunks.push(chunk);
    }

    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
        throw new Error('A origem do cardápio retornou um JSON inválido.');
    }
}

export async function downloadAndOptimizeImage(sourceUrl, baseUrl, tempDirectory) {
    const { response, url } = await openSafeResponse(sourceUrl, baseUrl);
    const contentType = String(response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/') || contentType === 'image/svg+xml') {
        response.resume();
        throw new Error('O endereço não retornou uma imagem raster suportada.');
    }

    const declaredLength = Number(response.headers['content-length'] ?? 0);
    if (declaredLength > MAX_IMAGE_BYTES) {
        response.resume();
        throw new Error('Imagem maior que 4 MB.');
    }

    const inputPath = path.join(tempDirectory, `${randomUUID()}.download`);
    const outputPath = path.join(tempDirectory, `${randomUUID()}.webp`);
    let received = 0;
    const limiter = new Transform({
        transform(chunk, _encoding, callback) {
            received += chunk.length;
            callback(received > MAX_IMAGE_BYTES ? new Error('Imagem maior que 4 MB.') : null, chunk);
        },
    });
    await pipeline(response, limiter, createWriteStream(inputPath, { flags: 'wx' }));

    await sharp(inputPath, { failOn: 'error', limitInputPixels: 24_000_000 })
        .rotate()
        .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80, effort: 3 })
        .toFile(outputPath);

    return { inputPath, outputPath, finalUrl: url.href };
}