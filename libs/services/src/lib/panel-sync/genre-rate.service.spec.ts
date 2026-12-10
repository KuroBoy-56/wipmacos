import { Injector, runInInjectionContext } from '@angular/core';
import { GenreRateService } from './genre-rate.service';
import { PanelSyncService } from './panel-sync.service';

describe('GenreRateService', () => {
    let calls: { q: string; t: string; id?: string; n?: string }[][];
    let answer: (items: { q: string }[]) => Record<string, string>;

    function service(): GenreRateService {
        const sync = {
            genreRate: async (items: { q: string; t: string }[]) => {
                calls.push(items);
                return { success: true, r: answer(items) };
            },
        };
        const injector = Injector.create({ providers: [{ provide: PanelSyncService, useValue: sync }] });
        return runInInjectionContext(injector, () => new GenreRateService());
    }

    const flush = async () => {
        jest.advanceTimersByTime(16_000);
        for (let i = 0; i < 10; i++) await Promise.resolve();
    };

    beforeEach(() => {
        localStorage.clear();
        jest.useFakeTimers();
        calls = [];
    });
    afterEach(() => jest.useRealTimers());

    it('asks the panel once, keeps the genres and asks again what was still «wait»', async () => {
        const s = service();
        const potter = { type: 'movie' as const, title: 'Harry Potter (2001)', year: '' };
        const conjuring = { type: 'movie' as const, title: 'El conjuro', tmdb: '138843' };
        let first = true;
        answer = (items) =>
            Object.fromEntries(items.map(({ q }) => [q, q === 'm:138843' ? 'terror,suspenso' : first ? 'wait' : 'aventura,fantasia']));
        s.want([potter, conjuring]);
        expect(s.pending()).toBe(2);
        await flush();
        expect(calls[0]).toEqual([
            expect.objectContaining({ t: 'm', n: 'Harry Potter (2001)', y: '' }),
            { q: 'm:138843', t: 'm', id: '138843' },
        ]);
        expect(s.genres(conjuring)).toEqual(['terror', 'suspenso']);
        expect(s.genres(potter)).toBeNull();
        expect(s.rev()).toBe(1);
        first = false;
        await flush();
        expect(s.genres(potter)).toEqual(['aventura', 'fantasia']);
        expect(s.pending()).toBe(0);
        // saved: another start does not ask again
        const again = service();
        again.want([potter, conjuring]);
        await flush();
        expect(calls.length).toBe(2);
        expect(again.genres(potter)).toEqual(['aventura', 'fantasia']);
    });

    it('«?» (not on TMDB) is not a genre list', async () => {
        const s = service();
        answer = (items) => Object.fromEntries(items.map(({ q }) => [q, '?']));
        const x = { type: 'series' as const, title: 'Nada' };
        s.want([x]);
        await flush();
        expect(calls[0][0].t).toBe('s');
        expect(s.genres(x)).toBeNull();
        expect(s.rev()).toBe(0);
    });
});
