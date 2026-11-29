import { ChangeDetectionStrategy, Component, computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { XtreamStore } from '@iptvnator/portal/xtream/data-access';

interface Entering {
    name: string;
    avatar: string;
    /** dónde estaba su avatar en «¿Quién está viendo?» (desde ahí va al centro) */
    from: DOMRect | null;
    at: number;
}

// al menos 5 s (como las TV): Inicio, «En vivo ahora» y Explorar se arman detrás; si el catálogo todavía carga, hasta
// que termine, como Roku (como mucho 90 s; la primera vez baja películas, series y canales)
const MIN_MS = 5_000;
export const PROFILE_MAX_MS = 90_000;
/** lo que tarda el avatar en irse del centro al de la barra mientras el fondo se desvanece */
export const PROFILE_EXIT_MS = 560;

/** el avatar de la barra de arriba (workspace-nf-header, con perfiles a la izquierda); sin él, arriba a la izquierda */
function headerAvatar(): Pick<DOMRect, 'left' | 'top' | 'width' | 'height'> {
    const r = document.querySelector('.nf-header--prof .nf-avatar')?.getBoundingClientRect();
    if (r && r.width > 0 && r.height > 0) return { left: r.left, top: r.top, width: r.width, height: r.height };
    return { left: 24, top: 14, width: 34, height: 34 };
}

/**
 * Al elegir un perfil (como Android y Netflix): su avatar va al centro con el circulito debajo mientras en segundo
 * plano se arma Inicio (catálogo y, en el perfil infantil, el filtro), con el porcentaje. Cuando el catálogo está listo y
 * pasaron al menos 5 s (o a los 90 s) el avatar va animado al de la barra de arriba mientras el fondo se desvanece, y se
 * quita.
 */
@Injectable({ providedIn: 'root' })
export class ProfileEnterService {
    private readonly store = inject(XtreamStore);
    readonly entering = signal<Entering | null>(null);
    /** saliendo: a dónde va el avatar (el de la barra) */
    readonly leavingTo = signal<Pick<DOMRect, 'left' | 'top' | 'width' | 'height'> | null>(null);
    private readonly ready = computed(() => this.store.isContentInitialized() && !this.store.isLoadingContent());

    constructor() {
        effect(() => {
            const e = this.entering();
            if (!e || !this.ready()) return;
            untracked(() => setTimeout(() => this.leave(e), Math.max(150, MIN_MS - (Date.now() - e.at))));
        });
    }

    begin(name: string, avatar: string, el: Element | null): void {
        const e: Entering = { name, avatar, from: el?.getBoundingClientRect() ?? null, at: Date.now() };
        this.leavingTo.set(null);
        this.entering.set(e);
        setTimeout(() => this.leave(e), PROFILE_MAX_MS);
        this.startPct(e);
    }

    /**
     * porcentaje de la carga: películas, series y canales son un tercio cada uno; el que se baja avanza solo con el
     * tiempo sin llegar a su parte, nunca vuelve atrás y con todo listo es 100
     */
    readonly pct = signal(0);
    private pctTimer: ReturnType<typeof setInterval> | null = null;
    private startPct(e: Entering): void {
        if (this.pctTimer) clearInterval(this.pctTimer);
        this.pct.set(0);
        let seen = -1;
        let since = Date.now();
        const tick = (): void => {
            if (this.entering() !== e) {
                if (this.pctTimer) clearInterval(this.pctTimer);
                this.pctTimer = null;
                return;
            }
            const st = this.store.contentLoadStateByType() as Record<string, string>;
            const done = ['vod', 'series', 'live'].filter((k) => st[k] === 'ready' || st[k] === 'error').length;
            if (done !== seen) {
                seen = done;
                since = Date.now();
            }
            const sec = (Date.now() - since) / 1000;
            const target = this.ready() ? 100 : Math.min(99, Math.floor(((done + 0.9 * (1 - Math.exp(-sec / 12))) / 3) * 100));
            if (target > this.pct()) this.pct.set(target);
        };
        tick();
        this.pctTimer = setInterval(tick, 250);
    }

    /** todo listo: el avatar va a la barra y el contenido aparece debajo; al terminar se quita */
    private leave(e: Entering): void {
        if (this.entering() !== e || this.leavingTo()) return;
        this.leavingTo.set(headerAvatar());
        setTimeout(() => {
            if (this.entering() !== e) return;
            this.entering.set(null);
            this.leavingTo.set(null);
        }, PROFILE_EXIT_MS + 40);
    }
}

@Component({
    selector: 'app-profile-enter',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (svc.entering(); as e) {
            <div class="pe" [class.out]="svc.leavingTo()" role="status" [attr.aria-label]="e.name">
                <img class="pe-av" [src]="e.avatar" alt="" [style]="pos(e)" />
                <div class="pe-below" [class.on]="moved() && !svc.leavingTo()">
                    <b>{{ e.name }}</b>
                    <span class="pe-spin" aria-hidden="true"></span>
                    <span class="pe-pct">{{ svc.pct() }}%</span>
                </div>
            </div>
        }
    `,
    styles: `
        .pe { position: fixed; inset: 0; z-index: 2000; background: var(--nf-bg, #141414); animation: peFade 0.25s ease-out; }
        /* todo listo: el fondo se desvanece y el avatar va al de la barra (pos) */
        .pe.out { background: transparent; transition: background 0.56s ease-in-out; pointer-events: none; }
        .pe.out .pe-av { transition-duration: 0.56s; transition-timing-function: cubic-bezier(0.65, 0, 0.35, 1); }
        @keyframes peFade { from { background: transparent; } }
        .pe-av { position: absolute; object-fit: cover; border-radius: 10px; background: #333; transition: all 0.48s cubic-bezier(0.4, 0, 0.2, 1); }
        .pe-below { position: absolute; left: 0; right: 0; top: calc(50% + 80px); display: flex; flex-direction: column; align-items: center; gap: 22px; color: #fff; opacity: 0; transition: opacity 0.25s 0.3s; }
        .pe-below.on { opacity: 1; }
        .pe.out .pe-below { transition: opacity 0.18s; }
        .pe-below b { font-size: 22px; }
        .pe-pct { margin-top: -8px; font-size: 15px; font-weight: 700; opacity: 0.7; font-variant-numeric: tabular-nums; }
        .pe-spin { width: 42px; height: 42px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, 0.15); border-top-color: var(--nf-red, #e50914); animation: peSpin 0.9s linear infinite; }
        @keyframes peSpin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .pe-av { transition: none; } .pe-spin { animation-duration: 2s; } }
    `,
})
export class ProfileEnterComponent {
    protected readonly svc = inject(ProfileEnterService);
    /** el primer cuadro va en su lugar de antes; el siguiente, al centro (la transición CSS lo mueve) */
    protected readonly moved = signal(false);

    constructor() {
        effect(() => {
            if (!this.svc.entering()) return untracked(() => this.moved.set(false));
            untracked(() => requestAnimationFrame(() => requestAnimationFrame(() => this.moved.set(true))));
        });
    }

    protected pos(e: Entering): string {
        const size = 150;
        const to = this.svc.leavingTo();
        if (to) return `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;border-radius:6px`;
        if (!this.moved() && e.from) return `left:${e.from.left}px;top:${e.from.top}px;width:${e.from.width}px;height:${e.from.height}px`;
        return `left:calc(50% - ${size / 2}px);top:calc(50% - ${size}px);width:${size}px;height:${size}px`;
    }
}
