import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, parseStructuredOutput, prefixRecordRefs, toImportPayload } from '../src/parser.js';

test('parses flat records into products, multiple images and complement trees', () => {
    const output = [
        'CAT | bebidas | Bebidas',
        'PROD | suco | bebidas | Suco | Natural | 12,90 | 10,90',
        'PROD_IMG | suco | /images/suco.jpg',
        'PROD_IMG | suco | https://cdn.example.com/suco-2.jpg',
        'GRP | tamanho | suco | Escolha o tamanho | 1 | 2',
        'OPT | grande | tamanho | Grande | 3,50',
        'OPT_IMG | grande | https://cdn.example.com/grande.jpg',
    ].join('\n');

    const catalog = parseStructuredOutput(output, 'https://menu.example.com/cardapio', true);
    assert.equal(catalog.products.length, 1);
    assert.equal(catalog.products[0].price, 12.9);
    assert.equal(catalog.products[0].promotional_price, 10.9);
    assert.deepEqual(catalog.products[0].imageUrls, [
        'https://menu.example.com/images/suco.jpg',
        'https://cdn.example.com/suco-2.jpg',
    ]);
    assert.equal(catalog.products[0].groups[0].options[0].imageUrls[0], 'https://cdn.example.com/grande.jpg');
    assert.equal(toImportPayload(catalog).products[0].groups[0].options[0].price, 3.5);
});

test('links image and option records even when the model emits them before their owner', () => {
    const catalog = parseStructuredOutput([
        'PROD_IMG | p1 | /foto.jpg',
        'OPT_IMG | o1 | /opcao.jpg',
        'OPT | o1 | g1 | Adicional | 2,00',
        'GRP | g1 | p1 | Extras | 0 | 2',
        'PROD | p1 | c1 | Produto | | 10,00 |',
    ].join('\n'), 'https://menu.example.com', true);

    assert.equal(catalog.products[0].imageUrls[0], 'https://menu.example.com/foto.jpg');
    assert.equal(catalog.products[0].groups[0].options[0].imageUrls[0], 'https://menu.example.com/opcao.jpg');
});

test('tolerates malformed model lines, markdown fences, and disables complement parsing', () => {
    const catalog = parseStructuredOutput([
        '```text',
        'PROD | p1 | c1 | Café | | R$ 8,50 |',
        'PROD | inválido | c1 | Sem preço | | texto |',
        'GRP | g1 | p1 | Extras | 0 | 1',
        '```',
    ].join('\n'), 'https://example.com', false);

    assert.equal(catalog.products.length, 1);
    assert.equal(catalog.products[0].price, 8.5);
    assert.equal(catalog.products[0].groups.length, 0);
    assert.ok(catalog.warnings.length > 0);
});

test('normalizes Brazilian and international prices and rejects invalid values', () => {
    assert.equal(parsePrice('R$ 1.234,56'), 1234.56);
    assert.equal(parsePrice('1,234.56'), 1234.56);
    assert.equal(parsePrice(''), null);
    assert.equal(parsePrice('-10'), null);
});

test('prefixes all cross-record references per HTML chunk', () => {
    assert.equal(prefixRecordRefs('PROD | p1 | c1 | Item | | 4 |', 3), 'PROD | p3-p1 | p3-c1 | Item |  | 4 |');
});