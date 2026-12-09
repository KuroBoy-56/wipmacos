import { electronFetch } from './electron-fetch';

/** RFC 8484 DNS query (type A, recursion desired, id 0) for a hostname. */
export function dnsQuery(hostname: string): Buffer {
    const labels = hostname.replace(/\.$/, '').split('.').map((label) => {
        const bytes = Buffer.from(label, 'ascii');
        return Buffer.concat([Buffer.from([bytes.length]), bytes]);
    });
    return Buffer.concat([
        Buffer.from([0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0]),
        ...labels,
        Buffer.from([0, 0, 1, 0, 1]),
    ]);
}

/** Skips a (possibly compressed) DNS name and returns the next offset. */
function skipName(msg: Buffer, offset: number): number {
    while (offset < msg.length) {
        const len = msg[offset];
        if (len === 0) return offset + 1;
        if ((len & 0xc0) === 0xc0) return offset + 2;
        offset += len + 1;
    }
    throw new Error('net::ERR_DNS_MALFORMED_RESPONSE');
}

/** IPv4 addresses of the A records in a DNS response (CNAMEs are skipped). */
export function dnsAnswerIPv4(msg: Buffer): string[] {
    if (msg.length < 12) throw new Error('net::ERR_DNS_MALFORMED_RESPONSE');
    const questions = msg.readUInt16BE(4);
    const answers = msg.readUInt16BE(6);
    let offset = 12;
    for (let i = 0; i < questions; i += 1) offset = skipName(msg, offset) + 4;
    const addresses: string[] = [];
    for (let i = 0; i < answers && offset + 10 <= msg.length; i += 1) {
        offset = skipName(msg, offset);
        const type = msg.readUInt16BE(offset);
        const length = msg.readUInt16BE(offset + 8);
        offset += 10;
        if (type === 1 && length === 4) addresses.push(Array.from(msg.subarray(offset, offset + 4)).join('.'));
        offset += length;
    }
    return addresses;
}

/**
 * Windows 7 branch (Electron 22 has no session.resolveHost): asks a DoH server
 * directly in RFC 8484 wire format, which every provider of the DNS button supports.
 * shortcut: IPv4 (A) only; add AAAA if an IPv6-only line ever shows up.
 */
export async function dohResolve4(server: string, hostname: string): Promise<string[]> {
    const res = await electronFetch(`${server}?dns=${dnsQuery(hostname).toString('base64url')}`, {
        headers: { accept: 'application/dns-message' },
    });
    if (res.status !== 200) throw new Error(`net::ERR_DNS_SERVER_FAILED (HTTP ${res.status})`);
    return dnsAnswerIPv4(res.body);
}
