import { signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import {
    XtreamApiService,
    XtreamStore,
} from '@iptvnator/portal/xtream/data-access';
import { KidsFilterService, ParentalControlService } from '@iptvnator/services';
import { AccountInfoComponent } from './account-info.component';
import { latestAdded, serverName } from './account-latest';

describe('AccountInfoComponent', () => {
    let fixture: ComponentFixture<AccountInfoComponent>;
    let component: AccountInfoComponent;
    let xtreamApiService: {
        getAccountInfo: jest.Mock;
    };
    let currentPlaylist: WritableSignal<{ id: string } | null>;
    let liveStreams: WritableSignal<unknown[]>;
    let vodStreams: WritableSignal<unknown[]>;
    let serialStreams: WritableSignal<unknown[]>;
    let contentLoadStateByType: WritableSignal<Record<string, string>>;
    let hidden: Set<string>;

    beforeEach(async () => {
        xtreamApiService = {
            getAccountInfo: jest.fn().mockResolvedValue({
                user_info: {
                    active_cons: '0',
                    allowed_output_formats: ['m3u8', 'ts'],
                    max_connections: '2',
                    status: 'Active',
                    username: 'dialog-user',
                    exp_date: '1900000000',
                    created_at: '1700000000',
                },
                server_info: {
                    server_protocol: 'http',
                    url: 'dialog.example.test',
                    port: '80',
                    https_port: '443',
                    rtmp_port: '2052',
                    timezone: 'America/El_Salvador',
                    time_now: '2026-11-28 13:37:20',
                },
            }),
        };
        currentPlaylist = signal<{ id: string } | null>(null);
        liveStreams = signal<unknown[]>([]);
        vodStreams = signal<unknown[]>([{}, {}]);
        serialStreams = signal<unknown[]>([]);
        contentLoadStateByType = signal<Record<string, string>>({
            live: 'loading',
            vod: 'ready',
            series: 'ready',
        });
        hidden = new Set<string>();

        await TestBed.configureTestingModule({
            imports: [
                AccountInfoComponent,
                NoopAnimationsModule,
                TranslateModule.forRoot(),
            ],
            providers: [
                provideRouter([]),
                {
                    provide: MAT_DIALOG_DATA,
                    useValue: {
                        playlist: {
                            id: 'dialog-playlist',
                            title: 'Dialog Xtream',
                            serverUrl: 'https://dialog.example.test',
                            username: 'dialog-user',
                            password: 'dialog-secret',
                        },
                    },
                },
                { provide: XtreamApiService, useValue: xtreamApiService },
                {
                    provide: XtreamStore,
                    useValue: {
                        currentPlaylist,
                        liveStreams,
                        vodStreams,
                        serialStreams,
                        vodCategories: signal([{ category_id: '1', category_name: 'Acción' }, { category_id: '9', category_name: 'Adultos' }]),
                        serialCategories: signal([{ category_id: '2', category_name: 'Drama' }]),
                        contentLoadStateByType,
                        contentInitBlockReason: signal(null),
                    },
                },
                { provide: ParentalControlService, useValue: { hiddenIds: () => hidden } },
                { provide: KidsFilterService, useValue: { titles: (_k: string, items: unknown[]) => [...items] } },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(AccountInfoComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    });

    it('loads account info from dialog-supplied playlist credentials', () => {
        expect(xtreamApiService.getAccountInfo).toHaveBeenCalledWith({
            serverUrl: 'https://dialog.example.test',
            username: 'dialog-user',
            password: 'dialog-secret',
        });
        expect(component.loadState()).toBe('ready');
        expect(component.playlistLabel()).toBe('Dialog Xtream');
    });

    it('shows only live channels, movies and series (no connections)', () => {
        expect(component.heroStats().map((stat) => stat.labelKey)).toEqual(['MPX.NAV.LIVE_CHANNELS', 'MPX.NAV.MOVIES', 'MPX.NAV.SERIES']);
        expect(component.heroStats().map((stat) => stat.value)).toEqual(['-', '-', '-']);
    });

    it('counts the loaded catalog of the same playlist, "…" while a type still loads', () => {
        currentPlaylist.set({ id: 'dialog-playlist' });
        expect(component.heroStats().map((stat) => stat.value)).toEqual(['…', '2', '0']);

        liveStreams.set([{}, {}, {}]);
        contentLoadStateByType.set({ live: 'ready', vod: 'ready', series: 'ready' });
        expect(component.heroStats().map((stat) => stat.value)).toEqual(['3', '2', '0']);
    });

    it('shows the user, the start and the expiry date, never the server', () => {
        const rows = component.userDetails();
        expect(rows.map((r) => r.labelKey)).toEqual([
            'XTREAM.ACCOUNT_INFO.USERNAME', 'XTREAM.ACCOUNT_INFO.CREATED', 'XTREAM.ACCOUNT_INFO.EXPIRES',
        ]);
        expect(rows[1].value).toContain('2023');
        expect(rows[2].value).toContain('2030');
        const html = (fixture.nativeElement as HTMLElement).innerHTML;
        for (const gone of ['America/El_Salvador', '2026-11-28 13:37:20', '2052', 'XTREAM.ACCOUNT_INFO.PORTS', 'XTREAM.ACCOUNT_INFO.PROTOCOL',
            'XTREAM.ACCOUNT_INFO.ALLOWED_FORMATS', 'XTREAM.ACCOUNT_INFO.ACTIVE_CONNECTIONS', 'XTREAM.ACCOUNT_INFO.SERVER', 'dialog.example.test', 'm3u8']) {
            expect(html).not.toContain(gone);
        }
        expect(html).toContain('dialog-user');
    });

    it('latest added: movies and series of this line mixed, newest first, with the parental filter', () => {
        currentPlaylist.set({ id: 'dialog-playlist' });
        vodStreams.set([
            { stream_id: 1, name: 'Vieja', category_id: '1', added: '1700000000' },
            { stream_id: 2, name: 'Nueva', category_id: '1', added: '1790000000' },
            { stream_id: 3, name: 'Sin fecha', category_id: '1' },
            { stream_id: 4, name: 'Adultos', category_id: '9', added: '1795000000' },
        ]);
        serialStreams.set([{ series_id: 7, name: 'Serie', category_id: '2', last_modified: '1792000000' }]);
        hidden = new Set(['9']);
        expect(component.latest().map((i) => `${i.type}:${i.title}`)).toEqual(['series:Serie', 'movie:Nueva', 'movie:Vieja']);
        expect(component.latestLink(component.latest()[0])).toEqual(['/workspace', 'xtreams', 'dialog-playlist', 'series', '2', '7']);
    });

    it('latest added: nothing for another playlist than the loaded one', () => {
        currentPlaylist.set({ id: 'other' });
        vodStreams.set([{ stream_id: 2, name: 'Nueva', category_id: '1', added: '1790000000' }]);
        expect(component.latest()).toEqual([]);
    });

    it('demo line: only DEMO and its end, never the server', () => {
        component.accountInfo.set({
            user_info: { is_trial: '1', username: 'DEMO', status: 'Active' },
            server_info: { url: '***************' },
        } as never);
        expect(component.serverTitle()).toBe('');
        expect(component.userDetails().map((r) => r.labelKey)).toEqual(['XTREAM.ACCOUNT_INFO.USERNAME', 'XTREAM.ACCOUNT_INFO.EXPIRES']);
        expect(component.userDetails()[0].value).toContain('DEMO');
    });
});

describe('account-latest helpers', () => {
    it('serverName keeps only the host', () => {
        expect(serverName('http://restreamlatam.online:80/')).toBe('restreamlatam.online');
        expect(serverName('restreamlatam.online')).toBe('restreamlatam.online');
        expect(serverName('')).toBe('');
    });

    it('latestAdded keeps at most the given number', () => {
        const vod = Array.from({ length: 20 }, (_, i) => ({ stream_id: i + 1, name: 'P' + i, category_id: '1', added: String(1700000000 + i) }));
        const out = latestAdded(vod, [], [], [], { hiddenIds: () => new Set<string>() }, { titles: (_k, items) => [...items] }, 5);
        expect(out.map((i) => i.id)).toEqual([20, 19, 18, 17, 16]);
    });
});
