import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchMenuDinoCatalog, isMenuDinoUrl } from '../src/menudino.js';

const merchantId = '1b86ed6a-ccbe-11f1-85b5-6045bd38ebc1';
const categoryId = '8ec33937-a374-4789-869c-1fb4ab06fc63';
const productId = 'f9e1538b-7e60-4073-9371-8061f8fb8999';
const baseUrl = 'https://cantinhobistropetiscaria.menudino.com/';
const html = `<meta property="og:image" content="https://files.menudino.com/merchants/${merchantId}/logo.png">`;

test('recognizes public MenuDino hostnames without accepting lookalike domains', () => {
    assert.equal(isMenuDinoUrl(baseUrl), true);
    assert.equal(isMenuDinoUrl('https://menudino.com/cardapio'), true);
    assert.equal(isMenuDinoUrl('https://menudino.com.example.org/'), false);
    assert.equal(isMenuDinoUrl('not a url'), false);
});

test('reads structured MenuDino products, categories, prices and image URLs', async () => {
    const requests = [];
    const progress = [];
    const catalog = await fetchMenuDinoCatalog({
        html,
        baseUrl,
        onProgress: async (state) => progress.push(state),
        requestJson: async (url, sourceUrl) => {
            requests.push({ url, sourceUrl });
            if (url.endsWith(`/categories/${merchantId}`)) {
                return { items: [{ id: categoryId, name: 'Petiscos' }] };
            }
            return {
                items: [
                    {
                        id: productId,
                        name: 'Pão de Alho',
                        description: 'Dourado e crocante.',
                        salePrice: 10.9,
                        largeImageUrl: 'files.menudino.com/merchants/example/items/pao.webp',
                        isPaused: false,
                    },
                    {
                        id: '39aeea6a-c3a5-4de5-970e-08d829b332e8',
                        name: 'Produto pausado',
                        salePrice: 9.5,
                        isPaused: true,
                    },
                ],
            };
        },
    });

    assert.equal(requests.length, 2);
    assert.equal(requests[0].sourceUrl, baseUrl);
    assert.match(requests[1].url, /\/items\/.+\/summary\?SellOnline=true&SellLocal=false$/);
    assert.deepEqual(progress, [{ current: 1, total: 1, category: 'Petiscos' }]);
    assert.deepEqual(catalog.categories, [{ ref: categoryId, name: 'Petiscos' }]);
    assert.equal(catalog.products.length, 1);
    assert.deepEqual(catalog.products[0], {
        ref: productId,
        category_ref: categoryId,
        name: 'Pão de Alho',
        description: 'Dourado e crocante.',
        price: 10.9,
        promotional_price: null,
        imageUrls: ['https://files.menudino.com/merchants/example/items/pao.webp'],
        groups: [],
    });
});

test('rejects MenuDino pages without a valid merchant identifier', async () => {
    await assert.rejects(
        fetchMenuDinoCatalog({ html: '<html></html>', baseUrl }),
        /identificar a loja MenuDino/,
    );
});