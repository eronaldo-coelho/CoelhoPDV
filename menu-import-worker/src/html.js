import * as cheerio from 'cheerio';

const REMOVED_TAGS = 'script,style,svg,noscript,iframe,object,embed,canvas,template,link,meta';
const URL_ATTRIBUTES = new Set([
    'src', 'data-src', 'data-original', 'data-lazy-src', 'data-original-src',
    'data-srcset', 'data-lazy-srcset', 'data-image', 'srcset', 'href',
]);
const STRUCTURE_ATTRIBUTES = new Set([
    'class', 'id', 'role', 'aria-label', 'itemprop', 'itemtype', 'data-name',
    'data-price', 'data-category', 'data-product-name', 'data-product-price', 'data-testid',
]);
const CHUNK_SIZE = 12_000;

export function sanitizeHtml(html) {
    const $ = cheerio.load(html, { decodeEntities: true });
    $(REMOVED_TAGS).remove();
    const removeComments = (node) => {
        if (!node.children) return;
        node.children = node.children.filter((child) => {
            if (child.type === 'comment') return false;
            removeComments(child);
            return true;
        });
    };
    removeComments($.root()[0]);

    $('*').each((_, element) => {
        const preserved = {};
        for (const [name, value] of Object.entries(element.attribs ?? {})) {
            const attribute = name.toLowerCase();
            if (URL_ATTRIBUTES.has(attribute) || STRUCTURE_ATTRIBUTES.has(attribute) || attribute === 'alt' || attribute === 'title') {
                preserved[attribute] = value.slice(0, URL_ATTRIBUTES.has(attribute) ? 2048 : 256);
            }
        }
        element.attribs = preserved;
    });

    return $.root().html()?.replace(/\s+/g, ' ').trim() ?? '';
}

export function splitHtml(html, maxCharacters = CHUNK_SIZE) {
    if (html.length <= maxCharacters) return [html];

    const $ = cheerio.load(html, { decodeEntities: false });
    const blocks = $('body').children().toArray().map((element) => $.html(element)).filter(Boolean);
    const chunks = [];
    let current = '';

    for (const block of blocks.length > 0 ? blocks : [html]) {
        const fragments = block.length > maxCharacters
            ? block.match(new RegExp(`[\\s\\S]{1,${maxCharacters}}`, 'g')) ?? [block]
            : [block];

        for (const fragment of fragments) {
            if (current && current.length + fragment.length > maxCharacters) {
                chunks.push(current);
                current = '';
            }
            current += `${current ? '\n' : ''}${fragment}`;
        }
    }

    if (current) chunks.push(current);
    return chunks;
}