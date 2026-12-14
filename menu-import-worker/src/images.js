import { readFile } from 'node:fs/promises';
import { Blob } from 'node:buffer';
import { downloadAndOptimizeImage } from './downloader.js';

export function collectImageOwners(catalog) {
    const byUrl = new Map();
    const add = (url, owner) => {
        if (!byUrl.has(url)) byUrl.set(url, []);
        const owners = byUrl.get(url);
        if (!owners.some((item) => item.type === owner.type && item.ref === owner.ref)) owners.push(owner);
    };

    for (const product of catalog.products) {
        for (const [sortOrder, url] of product.imageUrls.slice(0, 5).entries()) {
            add(url, { type: 'product', ref: product.ref, sort_order: sortOrder });
        }
        for (const group of product.groups) {
            for (const option of group.options) {
                for (const [sortOrder, url] of option.imageUrls.entries()) {
                    add(url, { type: 'option', ref: option.ref, sort_order: sortOrder });
                }
            }
        }
    }
    return byUrl;
}

export async function processImages({ catalog, job, tempDirectory, apiRequest, onWarning, onHeartbeat }) {
    const imageOwners = collectImageOwners(catalog);
    const entries = [...imageOwners.entries()];
    let nextIndex = 0;
    let completed = 0;
    let lastHeartbeatAt = Date.now();

    async function runNext() {
        while (nextIndex < entries.length) {
            const [url, owners] = entries[nextIndex++];
            try {
                const optimized = await downloadAndOptimizeImage(url, job.url, tempDirectory);
                const bytes = await readFile(optimized.outputPath);
                for (let ownerIndex = 0; ownerIndex < owners.length; ownerIndex += 250) {
                    const form = new FormData();
                    form.set('owners', JSON.stringify(owners.slice(ownerIndex, ownerIndex + 250)));
                    form.set('image', new Blob([bytes], { type: 'image/webp' }), 'optimized.webp');
                    await apiRequest(`/${job.id}/assets`, { method: 'POST', body: form, timeoutMs: 30_000 });
                }
            } catch (error) {
                onWarning(`Imagem ignorada (${new URL(url).hostname}): ${error.message}`);
            } finally {
                completed++;
                if (Date.now() - lastHeartbeatAt >= 20_000) {
                    lastHeartbeatAt = Date.now();
                    await onHeartbeat().catch((error) => onWarning(`Não foi possível atualizar o andamento: ${error.message}`));
                }
            }
        }
    }

    await Promise.all(Array.from({ length: Math.min(2, entries.length) }, () => runNext()));
    return { total: entries.length, completed };
}