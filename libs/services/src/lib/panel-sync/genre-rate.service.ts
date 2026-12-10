import { Injectable, inject, signal } from '@angular/core';
import { kidsRateKey, tenantStorageSuffix } from '@iptvnator/shared/interfaces';
import { PanelSyncService } from './panel-sync.service';

/** Lo que hace falta de un título para preguntar sus géneros. */
export interface GenreTitle {
    type: 'movie' | 'series';
    title: string;
    year?: string;
    tmdb?: string;
}

type Need = { t: 'm' | 's'; id?: string; n?: string; y?: string };
/** [géneros 'accion,terror' | '' | '?' | 'wait', unix s] */
type Entry = [string, number];

const DAY = 86400;
const EVERY_MS = 15_000;
const MAX_KEEP = 30_000;
const ttl = (v: string): number => (v === 'wait' ? 120 : v === '?' ? 7 * DAY : 30 * DAY);

/**
 * Géneros de Explorar según TMDB (api/genres.php del panel): cuando la categoría del servidor IPTV no dice el género
 * (una película que solo está en «Netflix»), Netflix + Terror igual la encuentra. Se pide en segundo plano, hasta 400
 * títulos por pedido, y se guarda por distribuidor con la misma clave de título que el perfil infantil.
 */
@Injectable({ providedIn: 'root' })
export class GenreRateService {
    private readonly sync = inject(PanelSyncService);

    /** sube cuando llegan géneros nuevos: las listas se vuelven a armar */
    readonly rev = signal(0);
    /** títulos que todavía esperan respuesta del panel */
    readonly pending = signal(0);

    private map: Record<string, Entry> | null = null;
    private mapKey = '';
    private queue = new Map<string, Need>();
    private running = false;
    private lastRun = 0;
    private timer: ReturnType<typeof setTimeout> | null = null;
    private dirty = false;

    /** Los géneros de TMDB del título (null = todavía no se sabe o TMDB no lo tiene). */
    genres(item: GenreTitle): readonly string[] | null {
        const v = this.value(this.key(item));
        return v === null || v === '?' ? null : v ? v.split(',') : [];
    }

    /** Pide en segundo plano los géneros que faltan (en ese orden). */
    want(items: readonly GenreTitle[]): void {
        for (const item of items) {
            const q = this.key(item);
            if (this.queue.has(q) || this.value(q) !== null) continue;
            const t = item.type === 'series' ? 's' : 'm';
            const id = String(item.tmdb ?? '');
            this.queue.set(q, /^[1-9]\d{0,8}$/.test(id) ? { t, id } : { t, n: item.title, y: item.year ?? '' });
        }
        this.pending.set(this.queue.size);
        this.schedule(0);
    }

    private key(item: GenreTitle): string {
        return kidsRateKey(item.type === 'series' ? 'series' : 'vod', item.title, item.year, item.tmdb);
    }

    private storeKey(): string {
        return 'genre_rate' + tenantStorageSuffix();
    }

    private load(): Record<string, Entry> {
        const key = this.storeKey();
        if (this.map && this.mapKey === key) return this.map;
        this.mapKey = key;
        try {
            this.map = JSON.parse(localStorage.getItem(key) || '{}') as Record<string, Entry>;
        } catch {
            this.map = {};
        }
        return this.map;
    }

    /** lo guardado y vigente ('wait' cuenta como no sabido) */
    private value(q: string): string | null {
        const e = this.load()[q];
        if (!e || e[0] === 'wait' || Date.now() / 1000 - e[1] > ttl(e[0])) return null;
        return e[0];
    }

    private schedule(ms: number): void {
        if (this.timer || this.running || !this.queue.size) return;
        const wait = Math.max(ms, this.lastRun + EVERY_MS - Date.now(), 0);
        this.timer = setTimeout(() => {
            this.timer = null;
            void this.run();
        }, wait);
    }

    /** hasta 3 pedidos de 400 por vez; lo que el panel deja en «wait» vuelve a la cola */
    private async run(): Promise<void> {
        this.running = true;
        this.lastRun = Date.now();
        let changed = false;
        try {
            const all = [...this.queue].slice(0, 1200); // lo que vuelve «wait» se pide en la tanda siguiente
            for (let i = 0; i < all.length; i += 400) {
                const batch = all.slice(i, i + 400);
                const j = await this.sync
                    .genreRate<{ success?: boolean; r?: Record<string, string> }>(batch.map(([q, x]) => ({ q, ...x })))
                    .catch(() => null);
                if (!j?.success || !j.r) break;
                const map = this.load();
                const now = Math.floor(Date.now() / 1000);
                for (const [q] of batch) {
                    const v = j.r[q];
                    if (typeof v !== 'string') continue;
                    if (v !== 'wait') {
                        this.queue.delete(q);
                        if (v !== '?' && v !== '') changed = true;
                    } else {
                        const need = this.queue.get(q) as Need;
                        this.queue.delete(q);
                        this.queue.set(q, need); // al final de la cola
                    }
                    map[q] = [v, now];
                    this.dirty = true;
                }
            }
            this.save();
        } finally {
            this.running = false;
            this.pending.set(this.queue.size);
        }
        if (changed) this.rev.update((n) => n + 1);
        this.schedule(EVERY_MS);
    }

    private save(): void {
        if (!this.dirty) return;
        this.dirty = false;
        const map = this.load();
        const keys = Object.keys(map);
        if (keys.length > MAX_KEEP) for (const q of keys.slice(0, keys.length - MAX_KEEP)) delete map[q];
        try {
            localStorage.setItem(this.storeKey(), JSON.stringify(map));
        } catch {
            // sin almacenamiento: valen hasta cerrar la app
        }
    }
}
