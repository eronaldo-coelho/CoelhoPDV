import * as cheerio from 'cheerio';
import { fetchPublicJson } from './downloader.js';
import { parsePrice } from './parser.js';

const MENU_DINO_HOST = /(^|\.)menudino\.com$/i;
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export function isMenuDinoUrl(value) {
    try {
        return MENU_DINO_HOST.test(new URL(value).hostname);
    } catch {
        return false;
    }
}

function findMerchantId(html) {
    const $ = cheerio.load(html);
    let merchantId = null;

    $('meta[property="og:image"]').each((_, element) => {
        const content = $(element).attr('content') ?? '';
        const match = content.match(/\/merchants\/([\da-f-]{36})\/logo\.png(?:[?#]|$)/i);
        if (match && UUID.test(match[1])) {
            merchantId = match[1];
            return false;
        }
    });

    return merchantId;
}

function normalizeImageUrl(value, baseUrl) {
    if (typeof value !== 'string' || value.trim() === '') {
        return null;
    }

    const raw = value.trim();
    const candidate = raw.startsWith('//')
        ? `${new URL(baseUrl).protocol}${raw}`
        : /^[\w.-]+\.[a-z]{2,}\//i.test(raw)
            ? `https://${raw}`
            : raw;

    try {
        const url = new URL(candidate, baseUrl);
        if (!['http:', 'https:'].includes(url.protocol)) {
            return null;
        }
        url.hash = '';
        return url.href;
    } catch {
        return null;
    }
}

function mapCatalog(categories, itemsByCategory, baseUrl) {
    const mappedCategories = [];
    const products = [];

    for (const category of categories) {
        if (!UUID.test(String(category?.id ?? '')) || typeof category.name !== 'string' || !category.name.trim()) {
            continue;
        }

        const categoryRef = category.id;
        mappedCategories.push({ ref: categoryRef, name: category.name.trim().slice(0, 255) });

        for (const item of itemsByCategory.get(categoryRef) ?? []) {
            const price = parsePrice(item?.salePrice);
            if (!UUID.test(String(item?.id ?? '')) || typeof item.name !== 'string' || !item.name.trim() || price === null || item.isPaused === true) {
                continue;
            }

            const imageUrl = normalizeImageUrl(item.largeImageUrl || item.smallImageUrl, baseUrl);
            products.push({
                ref: item.id,
                category_ref: categoryRef,
                name: item.name.trim().slice(0, 255),
                description: typeof item.description === 'string' ? item.description.trim().slice(0, 2000) : '',
                price,
                promotional_price: null,
                imageUrls: imageUrl ? [imageUrl] : [],
                groups: [],
            });
        }
    }

    return { categories: mappedCategories, products, warnings: [] };
}

export async function fetchMenuDinoCatalog({ html, baseUrl, requestJson = fetchPublicJson, onProgress = async () => {} }) {
    const pageUrl = new URL(baseUrl);
    if (!MENU_DINO_HOST.test(pageUrl.hostname)) {
        throw new Error('A importação estruturada só é compatível com páginas públicas do MenuDino.');
    }

    const merchantId = findMerchantId(html);
    if (!merchantId) {
        throw new Error('Não foi possível identificar a loja MenuDino nesta página.');
    }

    const apiBase = `${pageUrl.origin}/api/bff/catalog`;
    const categoriesResponse = await requestJson(`${apiBase}/categories/${merchantId}`, baseUrl);
    const categories = Array.isArray(categoriesResponse?.items) ? categoriesResponse.items : [];
    if (categories.length === 0 || categories.length > 100) {
        throw new Error('O MenuDino não retornou categorias válidas para importar.');
    }

    const itemsByCategory = new Map();
    for (const [index, category] of categories.entries()) {
        if (!UUID.test(String(category?.id ?? ''))) {
            continue;
        }

        await onProgress({ current: index + 1, total: categories.length, category: category.name });
        const summaryUrl = `${apiBase}/items/${merchantId}/${category.id}/summary?SellOnline=true&SellLocal=false`;
        const summary = await requestJson(summaryUrl, baseUrl);
        itemsByCategory.set(category.id, Array.isArray(summary?.items) ? summary.items : []);
    }

    return mapCatalog(categories, itemsByCategory, baseUrl);
}