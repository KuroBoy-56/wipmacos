import { normalizeTitle, titleYearsCompatible } from '@iptvnator/shared/interfaces';
import { NfItem } from './nf-item';

/** Keyword groups, same tables as the web player (includes/core.php). */
export interface NfTag {
    key: string;
    /**
     * Shown through the translate pipe: a translation key (genres, seasons)
     * or a brand name, which comes back unchanged.
     */
    label: string;
    kw: (string | RegExp)[];
    /** Platform tiles only. */
    img?: string;
    color?: string;
}

const IMG = './assets/images/platforms/';

export const NF_PLATFORMS: NfTag[] = [
    {
        key: 'netflix',
        label: 'Netflix',
        img: IMG + 'netflix.webp',
        kw: ['netflix'],
        color: '#e50914',
    },
    {
        key: 'disney',
        label: 'Disney+',
        img: IMG + 'disney.webp',
        kw: ['disney', 'pixar', 'star+', 'star plus'],
        color: '#113ccf',
    },
    {
        key: 'max',
        label: 'HBO Max',
        img: IMG + 'max.webp',
        kw: ['hbo', /\bmax\b/],
        color: '#5822b4',
    },
    {
        key: 'prime',
        label: 'Prime Video',
        img: IMG + 'prime.webp',
        kw: ['amazon', 'prime'],
        color: '#00a8e1',
    },
    {
        key: 'marvel',
        label: 'Marvel',
        img: IMG + 'marvel.webp',
        kw: ['marvel', /\bmcu\b/],
        color: '#ec1d24',
    },
    { key: 'apple', label: 'Apple TV+', img: IMG + 'apple.webp', kw: ['apple'], color: '#555' },
    {
        key: 'paramount',
        label: 'Paramount+',
        img: IMG + 'paramount.webp',
        kw: ['paramount'],
        color: '#0064ff',
    },
    { key: 'dc', label: 'DC', img: IMG + 'dc.webp', kw: [/\bdc\b/, 'dc comics'], color: '#0476f2' },
    {
        key: 'xmas',
        label: 'MPX.NF.TAG_XMAS',
        img: IMG + 'xmas.webp',
        kw: ['navidad', 'navide', 'christmas', 'xmas'],
        color: '#1f7a3a',
    },
    {
        key: 'halloween',
        label: 'MPX.NF.TAG_HALLOWEEN',
        img: IMG + 'halloween.webp',
        kw: ['halloween', 'terror', 'horror'],
        color: '#ff6a00',
    },
];

export const NF_GENRES: NfTag[] = [
    {
        key: 'accion',
        label: 'MPX.NF.TAG_ACCION',
        kw: ['accion', 'action', 'artes marciales'],
    },
    {
        key: 'suspenso',
        label: 'MPX.NF.TAG_SUSPENSO',
        kw: [
            'suspenso',
            'suspense',
            'thriller',
            'misterio',
            'mystery',
            'intriga',
        ],
    },
    { key: 'aventura', label: 'MPX.NF.TAG_AVENTURA', kw: ['aventura', 'adventure'] },
    { key: 'anime', label: 'MPX.NF.TAG_ANIME', kw: ['anime', 'crunchyroll', 'otaku'] },
    { key: 'drama', label: 'MPX.NF.TAG_DRAMA', kw: ['drama'] },
    { key: 'comedia', label: 'MPX.NF.TAG_COMEDIA', kw: ['comedia', 'comedy', 'humor'] },
    { key: 'terror', label: 'MPX.NF.TAG_TERROR', kw: ['terror', 'horror', 'miedo'] },
    {
        key: 'scifi',
        label: 'MPX.NF.TAG_SCIFI',
        kw: [
            'ciencia ficcion',
            'sci-fi',
            'scifi',
            'science fiction',
            'ficcion',
        ],
    },
    { key: 'fantasia', label: 'MPX.NF.TAG_FANTASIA', kw: ['fantasia', 'fantasy'] },
    {
        key: 'romance',
        label: 'MPX.NF.TAG_ROMANCE',
        kw: ['romance', 'romantic', 'romantica', 'romantico', 'amor'],
    },
    {
        key: 'crimen',
        label: 'MPX.NF.TAG_CRIMEN',
        kw: ['crimen', 'crime', 'policia', 'policiaco', 'mafia'],
    },
    {
        key: 'animacion',
        label: 'MPX.NF.TAG_ANIMACION',
        kw: [
            'animacion',
            'animation',
            'animada',
            'animado',
            'cartoon',
            'dibujos',
        ],
    },
    {
        key: 'infantil',
        label: 'MPX.NF.TAG_INFANTIL',
        kw: ['infantil', 'kids', 'ninos', 'familia', 'family', 'familiar'],
    },
    {
        key: 'documental',
        label: 'MPX.NF.TAG_DOCUMENTAL',
        kw: ['documental', 'documentary', 'docu'],
    },
    {
        key: 'belica',
        label: 'MPX.NF.TAG_BELICA',
        kw: ['belica', 'belico', 'guerra', 'war'],
    },
    {
        key: 'dorama',
        label: 'MPX.NF.TAG_DORAMA',
        kw: ['dorama', 'k-drama', 'kdrama', 'corea', 'korean', 'asiatic'],
    },
    { key: 'novela', label: 'MPX.NF.TAG_NOVELA', kw: ['novela', 'telenovela'] },
    { key: 'western', label: 'MPX.NF.TAG_WESTERN', kw: ['western', 'vaquer', 'oeste'] },
    {
        key: 'musical',
        label: 'MPX.NF.TAG_MUSICAL',
        kw: ['musical', 'music', 'musica', 'concierto'],
    },
    { key: 'deportes', label: 'MPX.NF.TAG_DEPORTES', kw: ['deporte', 'sport', 'futbol'] },
];

/** Genre rows on Inicio, in the web player's order. */
export const NF_HOME_GENRES = [
    'accion',
    'comedia',
    'terror',
    'anime',
    'drama',
    'suspenso',
    'aventura',
    'infantil',
    'scifi',
    'romance',
    'documental',
];

export function nfNorm(text: string): string {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// nombres de categoría normalizados (pocos cientos; se vacía si pasa de 5000)
const categoryNorm = new Map<string, string>();
const titleNorm = new WeakMap<NfItem, string>();

/** Título normalizado de un item, calculado una sola vez (filtro por título sin congelar). */
export function nfTitleNorm(item: NfItem): string {
    let norm = titleNorm.get(item);
    if (norm === undefined) {
        norm = nfNorm(item.title);
        titleNorm.set(item, norm);
    }
    return norm;
}

export function nfMatches(text: string, tag: NfTag): boolean {
    const cached = categoryNorm.get(text);
    const t = cached ?? nfNorm(text);
    if (cached === undefined) {
        if (categoryNorm.size > 5000) categoryNorm.clear();
        categoryNorm.set(text, t);
    }
    return tag.kw.some((kw) =>
        typeof kw === 'string' ? t.includes(kw) : kw.test(t)
    );
}

export interface NfNamedCategory {
    id: string;
    name: string;
}

/** Ids of the categories whose name matches the tag. */
export function nfCategoryIds(
    categories: NfNamedCategory[],
    tag: NfTag
): Set<string> {
    return new Set(
        categories.filter((c) => nfMatches(c.name, tag)).map((c) => c.id)
    );
}

/** Items whose category name matches the tag. */
export function nfTagItems(
    items: NfItem[],
    categories: NfNamedCategory[],
    tag: NfTag
): NfItem[] {
    const ids = nfCategoryIds(categories, tag);
    return items.filter((i) => ids.has(i.categoryId));
}

const yearOfItem = (i: NfItem): number | null => (i.year ? Number(i.year) : null);
const baseTitle = new WeakMap<NfItem, string>();
function nfBaseTitle(item: NfItem): string {
    let t = baseTitle.get(item);
    if (t === undefined) {
        t = normalizeTitle(item.title);
        baseTitle.set(item, t);
    }
    return t;
}

/**
 * Items of a genre, by title (as the web player's wp_filter): in a genre category (category_id / category_ids),
 * or its `genre` field has a keyword, or another title with the same normalized name (year-compatible) is in a genre
 * category, or («anime») the name says anime, or TMDB gives it that genre (`tmdbGenres`, api/genres.php of the panel:
 * a title that only sits in «Netflix» still shows under Terror). Pass the whole catalog of the type: the same-name
 * rule needs it.
 */
export function nfGenreItems(
    items: NfItem[],
    categories: NfNamedCategory[],
    tag: NfTag,
    tmdbGenres?: (item: NfItem) => readonly string[] | null
): NfItem[] {
    const ids = nfCategoryIds(categories, tag);
    const inCategory = (i: NfItem) =>
        ids.has(i.categoryId) || !!i.categoryIds?.some((c) => ids.has(c));
    const years = new Map<string, (number | null)[]>();
    for (const i of items) {
        if (!inCategory(i)) continue;
        const key = nfBaseTitle(i);
        const list = years.get(key);
        if (list) list.push(yearOfItem(i));
        else years.set(key, [yearOfItem(i)]);
    }
    return items.filter((i) => {
        if (inCategory(i)) return true;
        if (i.genre && nfMatches(i.genre, tag)) return true;
        if (tag.key === 'anime' && nfTitleNorm(i).includes('anime')) return true;
        if (tmdbGenres?.(i)?.includes(tag.key)) return true;
        const same = years.get(nfBaseTitle(i));
        return !!same?.some((y) => titleYearsCompatible(y, yearOfItem(i)));
    });
}

/** Genres with a category or, in some title's `genre` field, a keyword, or that TMDB gives to some title. */
export function nfAvailableGenres(
    tags: NfTag[],
    categories: NfNamedCategory[],
    items: NfItem[],
    tmdbGenres?: (item: NfItem) => readonly string[] | null
): NfTag[] {
    const genres = new Set<string>();
    const tmdb = new Set<string>();
    for (const i of items) {
        if (i.genre) genres.add(i.genre);
        for (const g of tmdbGenres?.(i) ?? []) tmdb.add(g);
    }
    return tags.filter(
        (tag) =>
            tmdb.has(tag.key) ||
            categories.some((c) => nfMatches(c.name, tag)) ||
            [...genres].some((g) => nfMatches(g, tag))
    );
}

/** Tags that have at least one category in the catalog. */
export function nfAvailable(
    tags: NfTag[],
    categories: NfNamedCategory[]
): NfTag[] {
    return tags.filter((tag) => categories.some((c) => nfMatches(c.name, tag)));
}

export function nfFindTag(key: string | null | undefined): NfTag | null {
    return [...NF_PLATFORMS, ...NF_GENRES].find((t) => t.key === key) ?? null;
}
