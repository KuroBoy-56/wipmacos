import { net } from 'electron';

export interface ElectronFetchResponse {
    status: number;
    body: Buffer;
    text: () => Promise<string>;
}

/**
 * Windows 7 branch (Electron 22): stand-in for net.fetch (Electron 25+) over
 * net.request, so requests keep going through Chromium's network stack and DNS route.
 * shortcut: buffers the whole body (no streaming); fine for the small panel/VLC/DoH replies.
 */
export function electronFetch(
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string } = {}
): Promise<ElectronFetchResponse> {
    return new Promise((resolve, reject) => {
        const request = net.request({ url, method: init.method ?? 'GET' });
        for (const [name, value] of Object.entries(init.headers ?? {})) request.setHeader(name, value);
        request.on('response', (response) => {
            const chunks: Buffer[] = [];
            response.on('data', (chunk) => chunks.push(chunk));
            response.on('error', reject);
            response.on('end', () => {
                const body = Buffer.concat(chunks);
                resolve({ status: response.statusCode, body, text: async () => body.toString('utf8') });
            });
        });
        request.on('error', reject);
        request.end(init.body);
    });
}
