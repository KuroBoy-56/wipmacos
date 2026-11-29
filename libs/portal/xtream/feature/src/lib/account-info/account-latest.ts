import type { KidsFilterService, ParentalControlService } from '@iptvnator/services';
import { NfItem, toNfItems } from '../nf/nf-item';

/** cuántos títulos muestra «Lo último agregado» de Información de la cuenta */
export const ACCOUNT_LATEST_MAX = 25;

interface Category {
    id: string;
    name: string;
}

function toCategories(list: readonly unknown[]): Category[] {
    const out: Category[] = [];
    for (const raw of list as Record<string, unknown>[]) {
        if (!raw || raw['hidden'] === true || raw['hidden'] === 1) continue;
        const id = String(raw['id'] ?? raw['category_id'] ?? '');
        const name = String(raw['name'] ?? raw['category_name'] ?? '').trim();
        if (id && name) out.push({ id, name });
    }
    return out;
}

/**
 * Información de la cuenta › Lo último agregado: las películas y series del catálogo cargado con la fecha de alta
 * más nueva, mezcladas, con el mismo filtro que Inicio (control parental y perfil infantil). Sin fecha, no entran.
 */
export function latestAdded(
    vodStreams: readonly unknown[],
    vodCategories: readonly unknown[],
    serialStreams: readonly unknown[],
    serialCategories: readonly unknown[],
    parental: Pick<ParentalControlService, 'hiddenIds'>,
    kids: Pick<KidsFilterService, 'titles'>,
    max = ACCOUNT_LATEST_MAX
): NfItem[] {
    const read = (i: NfItem) => ({ id: String(i.id), name: i.title, categoryId: i.categoryId, genre: i.genre, year: i.year, tmdb: i.tmdb });
    const visible = (items: NfItem[], cats: Category[], kind: 'vod' | 'series') => {
        const hidden = parental.hiddenIds(cats, (c) => c.name, (c) => c.id, kind);
        const shown = hidden.size ? items.filter((i) => !hidden.has(i.categoryId)) : items;
        return kids.titles(kind, shown, cats, read);
    };
    const movieCats = toCategories(vodCategories);
    const seriesCats = toCategories(serialCategories);
    const all = [
        ...visible(toNfItems(vodStreams, 'movie'), movieCats, 'vod'),
        ...visible(toNfItems(serialStreams, 'series'), seriesCats, 'series'),
    ].filter((i) => i.added > 0);
    return all.sort((a, b) => b.added - a.added).slice(0, max);
}

/** el servidor de la línea sin http(s):// ni puerto ni ruta: «restreamlatam.online» */
export function serverName(url?: string | null): string {
    const s = String(url ?? '').trim();
    if (!s) return '';
    const m = s.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?([^/:?#]+)/i);
    return m ? m[1] : s;
}
