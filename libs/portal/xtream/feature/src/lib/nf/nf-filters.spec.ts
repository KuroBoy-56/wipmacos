import {
    NF_GENRES,
    NF_PLATFORMS,
    nfAvailable,
    nfAvailableGenres,
    nfFindTag,
    nfGenreItems,
    nfTagItems,
} from './nf-filters';
import { NfItem, nfLink, newestFirst, toNfItem, topRated } from './nf-item';

const item = (
    id: number,
    categoryId: string,
    extra: Partial<NfItem> = {}
): NfItem => ({
    id,
    type: 'movie',
    title: `T${id}`,
    poster: '',
    rating: '',
    categoryId,
    added: id,
    ...extra,
});

describe('Netflix catalog helpers', () => {
    const categories = [
        { id: '1', name: 'NETFLIX Estrenos' },
        { id: '2', name: 'Acción y Aventura' },
        { id: '3', name: 'Infantiles' },
    ];

    it('finds platforms and genres by category name, accents ignored', () => {
        expect(nfAvailable(NF_PLATFORMS, categories).map((t) => t.key)).toEqual(
            ['netflix']
        );
        expect(nfAvailable(NF_GENRES, categories).map((t) => t.key)).toEqual(
            expect.arrayContaining(['accion', 'aventura', 'infantil'])
        );
        const netflix = nfFindTag('netflix');
        expect(
            netflix &&
                nfTagItems(
                    [item(1, '1'), item(2, '2')],
                    categories,
                    netflix
                ).map((i) => i.id)
        ).toEqual([1]);
    });

    it('does not match "max" inside other words', () => {
        const max = nfFindTag('max');
        if (!max) throw new Error('missing tag');
        expect(
            nfAvailable([max], [{ id: '9', name: 'Maximum Action' }])
        ).toEqual([]);
        expect(nfAvailable([max], [{ id: '9', name: 'Series MAX' }])).toEqual([
            max,
        ]);
    });

    it('normalizes store rows and builds detail links', () => {
        const row = toNfItem(
            {
                xtream_id: 5,
                title: 'Matrix',
                poster_url: 'p.jpg',
                rating: '78',
                category_id: 7,
                added: '1700000000',
            },
            'series'
        );
        expect(row).toEqual({
            id: 5,
            type: 'series',
            title: 'Matrix',
            poster: 'p.jpg',
            rating: '7.8',
            categoryId: '7',
            added: 1700000000,
            tmdb: '',
            year: '',
            genre: '',
        });
        // genre for the kids profile filter
        expect(toNfItem({ stream_id: 9, name: 'Dune', genre: 'Ciencia ficción' }, 'movie')).toMatchObject({ genre: 'Ciencia ficción' });
        // TMDB id and year (one panel poster per title, as Roku, Vega and Android)
        expect(toNfItem({ stream_id: 9, name: 'Dune', tmdb_id: '438631', releaseDate: '2021-10-22' }, 'movie')).toMatchObject({ tmdb: '438631', year: '2021' });
        expect(toNfItem({ stream_id: 9, name: 'Dune', tmdb: '0', year: 'abc' }, 'movie')).toMatchObject({ tmdb: '', year: '' });
        if (!row) throw new Error('no row');
        expect(nfLink('pl', row)).toEqual([
            '/workspace',
            'xtreams',
            'pl',
            'series',
            '7',
            '5',
        ]);
        expect(toNfItem({ title: 'no id' }, 'movie')).toBeNull();
    });

    it('sorts by date and rating', () => {
        const list = [
            item(1, 'a', { rating: '9.0' }),
            item(3, 'a'),
            item(2, 'a', { rating: '7.0' }),
        ];
        expect(newestFirst(list).map((i) => i.id)).toEqual([3, 2, 1]);
        expect(topRated(list).map((i) => i.id)).toEqual([1, 2, 3]);
    });

    describe('genre by title', () => {
        const cats = [
            { id: '1', name: 'NETFLIX' },
            { id: '2', name: 'ACCIÓN' },
            { id: '3', name: 'Drama' },
        ];
        const accion = nfFindTag('accion');
        const netflix = nfFindTag('netflix');
        if (!accion || !netflix) throw new Error('missing tag');
        const ids = (items: NfItem[]) =>
            nfTagItems(nfGenreItems(items, cats, accion), cats, netflix).map((i) => i.id);

        it('Netflix + Acción: category_ids, genre field and same title in the genre folder', () => {
            const items = [
                item(1, '1', { categoryIds: ['2'] }),
                item(2, '1', { genre: 'Action, Thriller' }),
                item(3, '1', { title: 'Heat (1995)', year: '1995' }),
                item(4, '2', { title: 'Heat', year: '1995' }),
                item(5, '1', { title: 'Heat', year: '2010' }),
                item(6, '1', { genre: 'Drama' }),
                item(7, '1', { title: 'Naruto Anime Special' }),
            ];
            expect(ids(items)).toEqual([1, 2, 3]);
            const anime = nfFindTag('anime');
            if (!anime) throw new Error('missing tag');
            expect(nfGenreItems(items, cats, anime).map((i) => i.id)).toEqual([7]);
        });

        it('Netflix + Terror / Anime: only in the Netflix folder, found by TMDB genres', () => {
            const terror = nfFindTag('terror');
            const anime = nfFindTag('anime');
            if (!terror || !anime) throw new Error('missing tag');
            const items = [
                item(1, '1', { title: 'El conjuro' }),
                item(2, '1', { title: 'Death Note', type: 'series' }),
                item(3, '1', { title: 'Sin TMDB' }),
            ];
            const tmdb: Record<number, string[] | null> = { 1: ['terror', 'suspenso'], 2: ['animacion', 'anime'], 3: null };
            const byTmdb = (i: NfItem) => tmdb[i.id] ?? null;
            const netflixWith = (tag: typeof terror, lookup?: typeof byTmdb) =>
                nfTagItems(nfGenreItems(items, cats, tag, lookup), cats, netflix).map((i) => i.id);
            // before: the server folder says nothing about the genre
            expect(netflixWith(terror)).toEqual([]);
            expect(netflixWith(anime)).toEqual([]);
            expect(netflixWith(terror, byTmdb)).toEqual([1]);
            expect(netflixWith(anime, byTmdb)).toEqual([2]);
            const chips = nfAvailableGenres(NF_GENRES, cats, items, byTmdb).map((t) => t.key);
            expect(chips).toEqual(expect.arrayContaining(['terror', 'anime', 'suspenso', 'animacion', 'accion', 'drama']));
            expect(chips).not.toContain('comedia');
        });

        it('without genre the platform filter is unchanged', () => {
            expect(nfTagItems([item(1, '1'), item(2, '2')], cats, netflix).map((i) => i.id)).toEqual([1]);
        });
    });
});
