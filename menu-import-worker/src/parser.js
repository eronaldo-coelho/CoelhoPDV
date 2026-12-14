const RECORD_FIELD_COUNTS = new Map([
    ['CAT', 3],
    ['PROD', 7],
    ['PROD_IMG', 3],
    ['GRP', 6],
    ['OPT', 5],
    ['OPT_IMG', 3],
]);

const cleanValue = (value) => String(value ?? '').replace(/[|\r\n]/g, ' ').replace(/\s+/g, ' ').trim();

export function parsePrice(value) {
    let normalized = cleanValue(value).replace(/(?:R\$|\$|€|£)/gi, '').replace(/\s/g, '');
    if (!normalized) return null;

    const comma = normalized.lastIndexOf(',');
    const dot = normalized.lastIndexOf('.');
    if (comma >= 0 && dot >= 0) {
        normalized = comma > dot
            ? normalized.replace(/\./g, '').replace(',', '.')
            : normalized.replace(/,/g, '');
    } else if (comma >= 0) {
        normalized = normalized.replace(',', '.');
    }

    const price = Number(normalized);
    return Number.isFinite(price) && price >= 0 && price <= 99_999_999 ? price : null;
}

function safeRef(value) {
    return cleanValue(value).replace(/[^\p{L}\p{N}_.:-]/gu, '').slice(0, 100);
}

function normalizeImageUrl(value, baseUrl) {
    const raw = cleanValue(value);
    if (!raw) return null;
    try {
        const url = new URL(raw, baseUrl);
        if (!['http:', 'https:'].includes(url.protocol)) return null;
        url.hash = '';
        return url.href;
    } catch {
        return null;
    }
}

export function prefixRecordRefs(text, partNumber) {
    const prefix = `p${partNumber}-`;
    return text.split(/\r?\n/).map((line) => {
        const fields = line.split('|').map((field) => field.trim());
        switch (fields[0]?.toUpperCase()) {
            case 'CAT': fields[1] = prefix + fields[1]; break;
            case 'PROD':
                fields[1] = prefix + fields[1];
                if (fields[2]) fields[2] = prefix + fields[2];
                break;
            case 'PROD_IMG': fields[1] = prefix + fields[1]; break;
            case 'GRP':
                fields[1] = prefix + fields[1];
                fields[2] = prefix + fields[2];
                break;
            case 'OPT':
                fields[1] = prefix + fields[1];
                fields[2] = prefix + fields[2];
                break;
            case 'OPT_IMG': fields[1] = prefix + fields[1]; break;
        }
        return fields.join(' | ').trimEnd();
    }).join('\n');
}

export function parseStructuredOutput(text, baseUrl, includeComplements = true) {
    const categories = new Map();
    const products = new Map();
    const groups = new Map();
    const pendingProductImages = new Map();
    const pendingOptionImages = new Map();
    const pendingOptions = new Map();
    const warnings = [];

    for (const [lineIndex, rawLine] of text.split(/\r?\n/).entries()) {
        const line = rawLine.trim().replace(/^```(?:\w+)?\s*/i, '').replace(/\s*```$/, '');
        if (!line) continue;
        const fields = line.split('|').map((field) => cleanValue(field));
        const type = fields[0]?.toUpperCase();
        if (!RECORD_FIELD_COUNTS.has(type) || fields.length !== RECORD_FIELD_COUNTS.get(type)) {
            warnings.push(`Linha ${lineIndex + 1} ignorada: formato de registro inválido.`);
            continue;
        }

        if (type === 'CAT') {
            const ref = safeRef(fields[1]);
            if (ref && fields[2]) categories.set(ref, { ref, name: fields[2].slice(0, 255) });
        } else if (type === 'PROD') {
            const ref = safeRef(fields[1]);
            const price = parsePrice(fields[5]);
            if (!ref || !fields[3] || price === null) {
                warnings.push(`Produto na linha ${lineIndex + 1} ignorado: nome ou preço inválido.`);
                continue;
            }
            products.set(ref, {
                ref,
                category_ref: safeRef(fields[2]),
                name: fields[3].slice(0, 255),
                description: fields[4].slice(0, 2000),
                price,
                promotional_price: parsePrice(fields[6]),
                imageUrls: products.get(ref)?.imageUrls ?? pendingProductImages.get(ref) ?? [],
                groups: products.get(ref)?.groups ?? [],
            });
        } else if (type === 'PROD_IMG' && fields[1]) {
            const ref = safeRef(fields[1]);
            const url = normalizeImageUrl(fields[2], baseUrl);
            if (url) {
                const images = pendingProductImages.get(ref) ?? [];
                if (!images.includes(url)) images.push(url);
                pendingProductImages.set(ref, images);
                const product = products.get(ref);
                if (product && !product.imageUrls.includes(url)) product.imageUrls.push(url);
            }
        } else if (includeComplements && type === 'GRP') {
            const ref = safeRef(fields[1]);
            const productRef = safeRef(fields[2]);
            const minimum = Number.parseInt(fields[4], 10);
            const maximum = Number.parseInt(fields[5], 10);
            if (!ref || !productRef || !fields[3] || !Number.isInteger(minimum) || !Number.isInteger(maximum)) continue;
            const group = {
                ref,
                product_ref: productRef,
                name: fields[3].slice(0, 255),
                min: Math.max(0, Math.min(50, minimum)),
                max: Math.max(1, Math.min(50, maximum)),
                options: [],
            };
            if (group.max < group.min) group.max = group.min;
            groups.set(ref, group);
        } else if (includeComplements && type === 'OPT') {
            const ref = safeRef(fields[1]);
            const group = groups.get(safeRef(fields[2]));
            const price = parsePrice(fields[4]);
            if (ref && fields[3] && price !== null) {
                const option = { ref, name: fields[3].slice(0, 255), price, imageUrls: pendingOptionImages.get(ref) ?? [] };
                if (group) {
                    if (!group.options.some((item) => item.ref === ref)) group.options.push(option);
                } else {
                    const options = pendingOptions.get(safeRef(fields[2])) ?? [];
                    options.push(option);
                    pendingOptions.set(safeRef(fields[2]), options);
                }
            }
        } else if (includeComplements && type === 'OPT_IMG' && fields[1]) {
            const ref = safeRef(fields[1]);
            const url = normalizeImageUrl(fields[2], baseUrl);
            if (url) {
                const images = pendingOptionImages.get(ref) ?? [];
                if (!images.includes(url)) images.push(url);
                pendingOptionImages.set(ref, images);
                for (const option of [...groups.values()].flatMap((group) => group.options)) {
                    if (option.ref === ref && !option.imageUrls.includes(url)) option.imageUrls.push(url);
                }
            }
        }
    }

    for (const group of groups.values()) {
        for (const option of pendingOptions.get(group.ref) ?? []) {
            if (!group.options.some((item) => item.ref === option.ref)) group.options.push(option);
        }
        const product = products.get(group.product_ref);
        if (product) product.groups.push(group);
    }

    return {
        categories: [...categories.values()],
        products: [...products.values()],
        warnings,
    };
}

export function toImportPayload(catalog) {
    return {
        categories: catalog.categories,
        products: catalog.products.map((product) => ({
            ref: product.ref,
            category_ref: product.category_ref || null,
            name: product.name,
            description: product.description,
            price: product.price,
            promotional_price: product.promotional_price,
            groups: product.groups.map((group) => ({
                ref: group.ref,
                name: group.name,
                min: group.min,
                max: group.max,
                options: group.options.map(({ ref, name, price }) => ({ ref, name, price })),
            })),
        })),
    };
}