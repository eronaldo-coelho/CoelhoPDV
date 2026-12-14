import dns from 'node:dns/promises';
import net from 'node:net';

function ipv4Number(address) {
    return address.split('.').reduce((result, part) => (result * 256) + Number(part), 0) >>> 0;
}

function ipv4InRange(address, network, prefix) {
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    return (ipv4Number(address) & mask) === (ipv4Number(network) & mask);
}

function ipv6Number(address) {
    let value = address.toLowerCase().split('%')[0];
    if (value.includes('.')) {
        const ipv4 = value.slice(value.lastIndexOf(':') + 1);
        const parts = ipv4.split('.').map(Number);
        value = `${value.slice(0, value.lastIndexOf(':'))}:${((parts[0] << 8) | parts[1]).toString(16)}:${((parts[2] << 8) | parts[3]).toString(16)}`;
    }
    const halves = value.split('::');
    const left = halves[0] ? halves[0].split(':') : [];
    const right = halves[1] ? halves[1].split(':') : [];
    const groups = halves.length === 2
        ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
        : left;
    return groups.reduce((result, group) => (result << 16n) | BigInt(`0x${group || '0'}`), 0n);
}

export function isPrivateAddress(address) {
    const version = net.isIP(address);
    if (version === 4) {
        return [
            ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
            ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
            ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
            ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
        ].some(([network, prefix]) => ipv4InRange(address, network, prefix));
    }
    if (version === 6) {
        const value = ipv6Number(address);
        const mappedIpv4 = (value >> 32n) === 0xffffn;
        if (mappedIpv4) {
            const ipv4 = [24n, 16n, 8n, 0n].map((shift) => Number((value >> shift) & 255n)).join('.');
            return isPrivateAddress(ipv4);
        }
        return value === 0n || value === 1n
            || (value >> 121n) === 0x7en
            || (value >> 118n) === 0x3fan
            || (value >> 120n) === 0xffn
            || (value >> 96n) === 0x20010db8n;
    }
    return true;
}

export async function resolvePublicHost(hostname) {
    const host = hostname.toLowerCase().replace(/\.$/, '');
    if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
        throw new Error('URL bloqueada por política de segurança de rede.');
    }

    const addresses = net.isIP(host)
        ? [{ address: host, family: net.isIP(host) }]
        : await dns.lookup(host, { all: true, verbatim: true });
    if (addresses.length === 0 || addresses.some(({ address }) => isPrivateAddress(address))) {
        throw new Error('O domínio resolve para um endereço privado ou não permitido.');
    }
    return addresses;
}

export function validatePublicUrl(value, baseUrl) {
    const url = new URL(value, baseUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
        throw new Error('Somente URLs HTTP/HTTPS públicas são aceitas.');
    }
    if (url.port && !['80', '443'].includes(url.port)) {
        throw new Error('Portas não padrão não são permitidas.');
    }
    return url;
}