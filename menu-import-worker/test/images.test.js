import test from 'node:test';
import assert from 'node:assert/strict';
import { collectImageOwners } from '../src/images.js';

test('deduplicates downloads while retaining ordered product and option owners', () => {
    const sharedUrl = 'https://cdn.example.com/shared.webp';
    const owners = collectImageOwners({
        products: [{
            ref: 'product-1',
            imageUrls: [sharedUrl, 'https://cdn.example.com/second.webp', sharedUrl],
            groups: [{ options: [{ ref: 'option-1', imageUrls: [sharedUrl] }] }],
        }],
    });

    assert.equal(owners.size, 2);
    assert.deepEqual(owners.get(sharedUrl), [
        { type: 'product', ref: 'product-1', sort_order: 0 },
        { type: 'option', ref: 'option-1', sort_order: 0 },
    ]);
});