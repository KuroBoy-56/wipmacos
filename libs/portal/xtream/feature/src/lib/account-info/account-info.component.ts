import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
} from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { KidsFilterService, ParentalControlService } from '@iptvnator/services';
import {
    XtreamAccountInfo,
    XtreamApiService,
    XtreamStore,
} from '@iptvnator/portal/xtream/data-access';
import { createLogger } from '@iptvnator/portal/shared/util';
import {
    demoEndText,
    demoLength,
    demoLengthKey,
    resolveXtreamPortalStatus,
    type XtreamAccountInfoDialogData,
} from '@iptvnator/shared/interfaces';
import { NfCardComponent } from '../nf/nf-card.component';
import { NfItem, nfLink } from '../nf/nf-item';
import { latestAdded, serverName } from './account-latest';

type AccountLoadState = 'loading' | 'ready' | 'error';

interface AccountStat {
    icon: string;
    labelKey: string;
    value: string;
    meter: number | null;
}

interface AccountDetailRow {
    labelKey: string;
    value: string;
    mono?: boolean;
    tone?: 'accent' | 'positive' | 'warning';
}

@Component({
    selector: 'app-account-info',
    imports: [MatButtonModule, MatDialogModule, MatIconModule, NfCardComponent, RouterLink, TranslatePipe],
    templateUrl: './account-info.component.html',
    styleUrl: './account-info.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountInfoComponent {
    readonly data =
        inject<XtreamAccountInfoDialogData | null>(MAT_DIALOG_DATA, {
            optional: true,
        }) ?? {};
    private readonly xtreamApiService = inject(XtreamApiService);
    private readonly xtreamStore = inject(XtreamStore);
    private readonly http = inject(HttpClient);
    private readonly translate = inject(TranslateService);
    private readonly logger = createLogger('XtreamAccountInfo');
    private readonly parental = inject(ParentalControlService);
    private readonly kids = inject(KidsFilterService);
    private readonly dialogRef = inject(MatDialogRef, { optional: true });

    readonly currentPlaylist = computed(
        () => this.data.playlist ?? this.xtreamStore.currentPlaylist()
    );
    readonly loadState = signal<AccountLoadState>('loading');
    readonly accountInfo = signal<XtreamAccountInfo | null>(null);
    readonly skeletonStats = [1, 2, 3];
    readonly skeletonPanels = [1];

    readonly isActive = computed(
        () => resolveXtreamPortalStatus(this.accountInfo()) === 'active'
    );
    
    // LECTURA DEL MARCADOR INDESTRUCTIBLE (Saltando la regla estricta de TypeScript)
    readonly isTrial = computed(() => {
        const playlist = this.currentPlaylist();
        const info = this.accountInfo();
        const pid = (playlist as any)?._id || (playlist as any)?.id;
        const isSessionDemo = pid ? localStorage.getItem(`is_demo_${pid}`) === 'true' : false;
        
        return info?.user_info?.is_trial === '1' || playlist?.title === 'DEMO' || isSessionDemo;
    });

    readonly playlistLabel = computed(() => {
        if (this.isTrial()) return 'DEMO';
        const playlist = this.currentPlaylist();
        const info = this.accountInfo();
        return (
            playlist?.title ||
            playlist?.name ||
            info?.server_info?.url ||
            info?.user_info?.username ||
            '-'
        );
    });

    /** el servidor (DNS) de la línea: «restreamlatam.online»; en una demo no se muestra */
    readonly serverTitle = computed(() => {
        if (this.isTrial()) return '';
        return serverName(this.accountInfo()?.server_info?.url) || serverName(this.currentPlaylist()?.serverUrl);
    });

    // solo lo necesario (como las apps de TV): canales en vivo, películas y series
    readonly heroStats = computed<AccountStat[]>(() => [
        {
            icon: 'live_tv',
            labelKey: 'MPX.NAV.LIVE_CHANNELS',
            value: this.contentCount('live', this.data.liveStreamsCount),
            meter: null,
        },
        {
            icon: 'movie',
            labelKey: 'MPX.NAV.MOVIES',
            value: this.contentCount('vod', this.data.vodStreamsCount),
            meter: null,
        },
        {
            icon: 'tv',
            labelKey: 'MPX.NAV.SERIES',
            value: this.contentCount('series', this.data.seriesCount),
            meter: null,
        },
    ]);

    // usuario y servidor; en una demo, solo lo que dice el panel (su fin con la hora exacta y su duración)
    readonly userDetails = computed<AccountDetailRow[]>(() => {
        if (this.isTrial()) {
            const length = demoLength();
            const lengthKey = length ? demoLengthKey(length) : null;
            const lengthText = lengthKey ? this.translate.instant(lengthKey.key, lengthKey.params) : '';
            const locale = this.translate.currentLang || this.translate.defaultLang;
            return [
                { labelKey: 'XTREAM.ACCOUNT_INFO.USERNAME', value: lengthText ? `DEMO · ${lengthText}` : 'DEMO', mono: true },
                { labelKey: 'XTREAM.ACCOUNT_INFO.EXPIRES', value: demoEndText(undefined, locale) || '-', tone: 'warning' },
            ];
        }
        return [
            {
                labelKey: 'XTREAM.ACCOUNT_INFO.USERNAME',
                value: this.accountInfo()?.user_info?.username || this.currentPlaylist()?.username || '-',
                mono: true,
            },
            // la fecha de inicio y la de caducidad de la línea (sin el servidor, como el web player)
            { labelKey: 'XTREAM.ACCOUNT_INFO.CREATED', value: this.lineDate(this.accountInfo()?.user_info?.created_at) },
            { labelKey: 'XTREAM.ACCOUNT_INFO.EXPIRES', value: this.lineDate(this.accountInfo()?.user_info?.exp_date), tone: 'accent' },
        ];
    });

    /** fecha de la línea (segundos de Xtream) en el idioma de la app: «29 de noviembre de 2026»; sin dato, «-» */
    private lineDate(v: string | number | null | undefined): string {
        const sec = Number(v);
        if (!Number.isFinite(sec) || sec <= 0) return '-';
        const locale = this.translate.currentLang || this.translate.defaultLang || 'es';
        try {
            return new Date(sec * 1000).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
        } catch {
            return new Date(sec * 1000).toLocaleDateString();
        }
    }

    /** Lo último agregado: películas y series del catálogo cargado (el de esta línea), las más nuevas primero */
    readonly latest = computed<NfItem[]>(() => {
        const store = this.xtreamStore;
        const own = this.data.playlist;
        if (own && own.id !== store.currentPlaylist()?.id) return [];
        return latestAdded(
            store.vodStreams() as unknown[],
            store.vodCategories() as unknown[],
            store.serialStreams() as unknown[],
            store.serialCategories() as unknown[],
            this.parental,
            this.kids
        );
    });

    latestLink(item: NfItem): string[] {
        return nfLink(String(this.currentPlaylist()?.id ?? ''), item);
    }

    /** al abrir un título, el diálogo se cierra (la ficha queda a la vista) */
    close(): void {
        this.dialogRef?.close();
    }

    constructor() {
        void this.reload();
    }

    async reload(): Promise<void> {
        const playlist = this.currentPlaylist();
        if (!playlist?.serverUrl || !playlist.username || !playlist.password) {
            this.loadState.set('error');
            this.accountInfo.set(null);
            return;
        }

        this.loadState.set('loading');
        try {
            const rawAccountInfo = await this.xtreamApiService.getAccountInfo({
                serverUrl: playlist.serverUrl,
                username: playlist.username,
                password: playlist.password,
            });

            const accountInfo = JSON.parse(JSON.stringify(rawAccountInfo));
            
            const pid = (playlist as any)?._id || (playlist as any)?.id;
            const isSessionDemo = pid ? localStorage.getItem(`is_demo_${pid}`) === 'true' : false;
            const isDemo = playlist.title === 'DEMO' || accountInfo?.user_info?.is_trial === '1' || isSessionDemo;

            if (isDemo && accountInfo?.user_info && accountInfo?.server_info) {
                accountInfo.user_info.is_trial = '1';
                accountInfo.user_info.username = 'DEMO';
                accountInfo.user_info.password = '**********';
                accountInfo.server_info.url = '***************';
                accountInfo.server_info.port = '***';
                accountInfo.server_info.https_port = '***';
                accountInfo.server_info.rtmp_port = '***';
                
                accountInfo.user_info.active_cons = '1';
                accountInfo.user_info.max_connections = '1';
            }

            this.accountInfo.set(accountInfo);
            this.loadState.set('ready');
        } catch (error) {
            this.logger.error('Failed to fetch account info', error);
            this.accountInfo.set(null);
            this.loadState.set('error');
        }
    }

    /**
     * Cantidad de contenido del servidor: la del catálogo cargado (se actualiza
     * sola) o la que trae el diálogo; "…" mientras ese tipo aún carga.
     */
    private contentCount(type: 'live' | 'vod' | 'series', given?: number): string {
        const store = this.xtreamStore;
        const own = this.data.playlist;
        // otro playlist que el del store: solo la cifra del diálogo
        if (own && own.id !== store.currentPlaylist()?.id) {
            return this.formatOptionalCount(given);
        }
        const loaded =
            type === 'live'
                ? store.liveStreams().length
                : type === 'vod'
                  ? store.vodStreams().length
                  : store.serialStreams().length;
        const count = Math.max(loaded, given !== undefined && Number.isFinite(given) ? given : 0);
        if (count > 0) return String(count);
        const state = store.contentLoadStateByType()[type];
        if (state === 'loading' || (state === 'idle' && !store.contentInitBlockReason())) {
            return '…';
        }
        return state === 'ready' ? '0' : this.formatOptionalCount(given);
    }

    private formatOptionalCount(value?: number): string {
        return Number.isFinite(value) ? String(value) : '-';
    }
}