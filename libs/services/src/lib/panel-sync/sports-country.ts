import { SportsLiveCategory, SportsLiveStream } from './panel-sports.types';

/*
 * Broadcast country: since 26 Nov the panel sends «ESPN 2» + «Honduras». Lists usually hold one channel per country
 * with the same name («ESPN 2 MX», «HN: ESPN 2»…), so the one of that country wins, by its name or its folder; before,
 * the shortest name won (another country's feed) and the match opened a channel showing something else (MotoGP).
 * Same table as Roku, Android and the TV apps.
 */
const COUNTRY: Record<string, string[]> = {
    mexico: ['mx', 'mex'], argentina: ['ar', 'arg'], colombia: ['co', 'col'], chile: ['cl', 'chi'], peru: ['pe', 'per'],
    ecuador: ['ec', 'ecu'], venezuela: ['ve', 'ven'], uruguay: ['uy', 'uru'], paraguay: ['py', 'par'], bolivia: ['bo', 'bol'],
    brasil: ['br', 'bra', 'brazil'], brazil: ['br', 'bra', 'brasil'], honduras: ['hn', 'hon'], guatemala: ['gt', 'gua'],
    'el salvador': ['sv', 'slv', 'salvador'], nicaragua: ['ni', 'nic'], 'costa rica': ['cr', 'crc'], panama: ['pa', 'pan'],
    'republica dominicana': ['do', 'dom', 'rd', 'dominicana'], 'dominican republic': ['do', 'dom', 'rd', 'dominicana'],
    'puerto rico': ['pr'], cuba: ['cu'], espana: ['es', 'esp', 'spain'], spain: ['es', 'esp', 'espana'],
    'estados unidos': ['us', 'usa', 'eeuu'], usa: ['us', 'eeuu'], 'united states': ['us', 'usa', 'eeuu'], canada: ['ca', 'can'],
    portugal: ['pt', 'por'], francia: ['fr', 'fra', 'france'], france: ['fr', 'fra', 'francia'], italia: ['it', 'ita', 'italy'],
    italy: ['it', 'ita', 'italia'], alemania: ['de', 'ger', 'germany'], germany: ['de', 'ger', 'alemania'],
    'reino unido': ['uk', 'gb'], 'united kingdom': ['uk', 'gb'], uk: ['gb'], latinoamerica: ['latam', 'latino', 'la'],
    'latin america': ['latam', 'latino', 'la'], latam: ['latino', 'la'],
};

const norm = (v: unknown): string =>
    String(v ?? '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

/** The country itself plus its usual short forms in channel and folder names. */
export function countryTokens(country: string | null | undefined): string[] {
    const n = norm(country);
    return n ? [n, ...(COUNTRY[n] ?? [])] : [];
}

const inCountry = (text: string, toks: readonly string[]): boolean => toks.some((t) => ` ${text} `.includes(` ${t} `));

const CAT_NAMES = new WeakMap<readonly SportsLiveCategory[], Map<string, string>>();

function catNames(categories: readonly SportsLiveCategory[]): Map<string, string> {
    let m = CAT_NAMES.get(categories);
    if (!m) {
        m = new Map(categories.map((c) => [String(c.category_id), norm(c.category_name)]));
        CAT_NAMES.set(categories, m);
    }
    return m;
}

/** `best`, or the channel of `same` (same name, no quality or country) that belongs to the broadcast country. */
export function pickByCountry(
    best: SportsLiveStream | null,
    same: readonly SportsLiveStream[],
    country: string | null | undefined,
    categories: readonly SportsLiveCategory[] = []
): SportsLiveStream | null {
    const toks = countryTokens(country);
    if (!best || !toks.length) return best;
    const cats = catNames(categories);
    const ok = (st: SportsLiveStream) => inCountry(norm(st.name), toks) || inCountry(cats.get(String(st.category_id ?? '')) ?? '', toks);
    return ok(best) ? best : (same.find(ok) ?? best);
}
