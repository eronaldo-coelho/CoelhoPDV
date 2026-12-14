import test from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateAddress, validatePublicUrl } from '../src/ssrf.js';

test('blocks local, private, link-local, and reserved addresses', () => {
    for (const address of ['127.0.0.1', '10.2.3.4', '172.20.1.1', '192.168.1.2', '169.254.169.254', '::1', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1']) {
        assert.equal(isPrivateAddress(address), true, `${address} should be rejected`);
    }
    assert.equal(isPrivateAddress('8.8.8.8'), false);
    assert.equal(isPrivateAddress('2606:4700:4700::1111'), false);
});

test('accepts public HTTP URLs and rejects unsupported schemes, credentials and ports', () => {
    assert.equal(validatePublicUrl('https://menu.example.com').protocol, 'https:');
    assert.throws(() => validatePublicUrl('file:///etc/passwd'));
    assert.throws(() => validatePublicUrl('http://user:pass@example.com'));
    assert.throws(() => validatePublicUrl('https://example.com:8080'));
});