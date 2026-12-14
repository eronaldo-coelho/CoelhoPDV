import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeHtml, splitHtml } from '../src/html.js';

test('removes active/noisy HTML while retaining catalog text and image URLs', () => {
    const html = '<!-- comment --><html><body><script>alert(1)</script><style>.x{}</style><svg><text>noise</text></svg><h2 onclick="x()">Bebidas</h2><img src="/suco.webp" data-src="/suco2.webp" onerror="x()" alt="Suco"><p>Suco natural R$ 12,90</p></body></html>';
    const sanitized = sanitizeHtml(html);
    assert.match(sanitized, /Bebidas/);
    assert.match(sanitized, /R\$ 12,90/);
    assert.match(sanitized, /src="\/suco.webp"/);
    assert.match(sanitized, /data-src="\/suco2.webp"/);
    assert.doesNotMatch(sanitized, /script|style|svg|onclick|onerror|comment/);
});

test('splits large HTML into bounded chunks without dropping content', () => {
    const html = `<body>${Array.from({ length: 10 }, (_, index) => `<section>Item ${index} ${'x'.repeat(30)}</section>`).join('')}</body>`;
    const chunks = splitHtml(html, 100);
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every((chunk) => chunk.length <= 100));
    assert.match(chunks.join(' '), /Item 9/);
});