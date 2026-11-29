import { Injector, runInInjectionContext } from '@angular/core';
import { setSessionDemo } from '@iptvnator/shared/interfaces';
import { panelProfile, reportPanelProfileGone } from '../panel-sync/panel-profile';
import { PanelSyncService } from '../panel-sync/panel-sync.service';
import { PROFILES_RECHECK_MS, PROFILES_WAIT_MS, ProfilesService, rememberLineMax } from './profiles.service';
import { parseProfiles } from './profiles.types';

const ON = {
    success: true,
    enabled: true,
    max: 3,
    canCreate: true,
    avatars: ['a.png'],
    profiles: [
        { id: 'main', name: 'Ana', avatar: 'a.png', locked: false },
        { id: 'p2', name: 'Niños', avatar: 'b.png', locked: false, kids: true },
    ],
};

describe('parseProfiles', () => {
    it('reads the panel answer and marks the main profile', () => {
        const d = parseProfiles(ON);
        expect(d?.enabled).toBe(true);
        expect(d?.max).toBe(3);
        expect(d?.profiles.map((p) => [p.id, p.main, p.kids])).toEqual([
            ['main', true, false],
            ['p2', false, true],
        ]);
    });

    it('turns profiles off when the owner did not enable them, and rejects errors', () => {
        expect(parseProfiles({ success: true, enabled: false })).toEqual(expect.objectContaining({ enabled: false, max: 1, profiles: [] }));
        expect(parseProfiles({ success: false, code: 'x' })).toBeNull();
        expect(parseProfiles(null)).toBeNull();
    });
});

describe('ProfilesService', () => {
    let answer: unknown;
    let requests: { action: string | null; fields: Record<string, unknown> }[];
    let sync: { profilesRequest: (action: string | null, fields: Record<string, unknown>) => Promise<unknown> };

    // the services Jest target has no Angular testing module: a plain injection context
    function service(): ProfilesService {
        sync = {
            profilesRequest: async (action, fields) => {
                requests.push({ action, fields });
                return answer;
            },
        };
        const injector = Injector.create({ providers: [{ provide: PanelSyncService, useValue: sync }] });
        return runInInjectionContext(injector, () => new ProfilesService());
    }

    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('session_user', 'line1');
        localStorage.setItem('session_server', 'http://dns.test:8080');
        answer = ON;
        requests = [];
    });

    afterEach(() => {
        setSessionDemo(false);
        jest.useRealTimers();
    });

    it('asks for a profile only with profiles on and more than one connection', async () => {
        const s = service();
        await s.ensure();
        expect(s.needed()).toBe(true);
        expect(localStorage.getItem('pf_on|line1@dns.test:8080')).toBe('1');
    });

    it('changes nothing with profiles off, a single connection or a demo line', async () => {
        answer = { ...ON, max: 1 };
        const one = service();
        await one.ensure();
        expect(one.needed()).toBe(false);

        answer = { success: true, enabled: false };
        const off = service();
        await off.ensure();
        expect(off.needed()).toBe(false);
        expect(localStorage.getItem('pf_on|line1@dns.test:8080')).toBe('0');

        answer = ON;
        setSessionDemo(true);
        const demo = service();
        await demo.ensure();
        expect(demo.needed()).toBe(false);
    });

    it('shows profiles in the same start when they were off last time and the owner turned them on', async () => {
        localStorage.setItem('pf_on|line1@dns.test:8080', '0');
        const s = service();
        await s.ensure();
        // the panel answered within PROFILES_RECHECK_MS: profiles now, not only on the next start
        expect(s.needed()).toBe(true);
        expect(localStorage.getItem('pf_on|line1@dns.test:8080')).toBe('1');
    });

    it('waits at most PROFILES_RECHECK_MS when they were off last time, and never switches mid-session', async () => {
        jest.useFakeTimers();
        localStorage.setItem('pf_on|line1@dns.test:8080', '0');
        const s = service();
        let reply: (v: unknown) => void = () => undefined;
        sync.profilesRequest = () => new Promise((r) => (reply = r));
        const done = s.ensure();
        jest.advanceTimersByTime(PROFILES_RECHECK_MS);
        await done;
        expect(s.needed()).toBe(false);
        reply(ON);
        await Promise.resolve();
        await Promise.resolve();
        // late answer: it counts for the next start
        expect(s.needed()).toBe(false);
        expect(localStorage.getItem('pf_on|line1@dns.test:8080')).toBe('1');
    });

    it('enters with the main profile when the panel does not answer in time', async () => {
        jest.useFakeTimers();
        const s = service();
        sync.profilesRequest = () => new Promise(() => undefined);
        const done = s.ensure();
        jest.advanceTimersByTime(PROFILES_WAIT_MS);
        await done;
        expect(s.needed()).toBe(false);
    });

    it('sends the chosen profile to progress.php and forgets it on 410 profile_gone', async () => {
        const s = service();
        await s.ensure();
        const kids = s.data()?.profiles[1];
        if (!kids) throw new Error('no profile');
        s.choose(kids);
        expect(panelProfile()).toBe('p2');
        expect(s.kids()).toBe(true);
        expect(localStorage.getItem('pf_last|line1@dns.test:8080')).toBe('p2');

        reportPanelProfileGone('p2');
        expect(s.profile()).toBeNull();
        expect(panelProfile()).toBe('');
        expect(s.gone()).toBe(1);
    });

    it('sends the line connections the app knows as the fallback max', async () => {
        rememberLineMax({ username: 'line1', server: 'https://dns.test:8080/' }, 8);
        const s = service();
        await s.ensure();
        expect(requests[0]).toEqual({ action: null, fields: { max: '5' } });
    });
});
