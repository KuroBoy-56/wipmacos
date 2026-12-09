jest.mock('electron', () => ({ net: {} }));

import { dnsAnswerIPv4, dnsQuery } from './doh';

describe('doh wire format', () => {
    it('encodes an A query', () => {
        expect(dnsQuery('a.bc').toString('hex')).toBe('000001000001000000000000' + '0161' + '026263' + '00' + '00010001');
    });

    it('reads A records after a compressed CNAME', () => {
        const question = dnsQuery('a.bc');
        const header = Buffer.from(question.subarray(0, 12));
        header.writeUInt16BE(2, 6); // two answers
        const cname = Buffer.concat([
            Buffer.from([0xc0, 12, 0, 5, 0, 1, 0, 0, 0, 60, 0, 4]),
            Buffer.from([1, 0x78, 0xc0, 14]), // "x" + pointer to "bc"
        ]);
        const a = Buffer.from([0xc0, 30, 0, 1, 0, 1, 0, 0, 0, 60, 0, 4, 203, 0, 113, 9]);
        expect(dnsAnswerIPv4(Buffer.concat([header, question.subarray(12), cname, a]))).toEqual(['203.0.113.9']);
    });
});
