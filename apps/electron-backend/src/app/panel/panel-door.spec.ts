const values = new Map<string, unknown>();
let choice = 'automatic';

jest.mock('../services/store.service', () => ({
    PANEL_DOOR: 'PANEL_DOOR',
    store: {
        get: jest.fn((key: string, fallback: unknown) => values.get(key) ?? fallback),
        set: jest.fn((key: string, value: unknown) => values.set(key, value)),
    },
}));
jest.mock('../services/smart-dns.service', () => ({ getDnsChoice: () => choice }));
import { setPanelPublicDoor } from '@iptvnator/shared/interfaces';
import { PANEL_DOOR_RECHECK_MS, rememberPanelDoor, startPanelDoor } from './panel-door';

describe('panel door memory', () => {
    beforeEach(() => {
        values.clear();
        choice = 'automatic';
        setPanelPublicDoor(false);
    });

    it('a chosen DNS provider sends the panel through the public door', () => {
        choice = 'cloudflare';
        expect(startPanelDoor(1000)).toBe(true);
    });

    it('starts on the public door it remembered, and tries the domain again after 6 h', () => {
        values.set('PANEL_DOOR', { pub: true, at: 0 });
        expect(startPanelDoor(PANEL_DOOR_RECHECK_MS - 1)).toBe(true);
        expect(startPanelDoor(PANEL_DOOR_RECHECK_MS)).toBe(false);
    });

    it('remembers the door that answered', () => {
        setPanelPublicDoor(true);
        rememberPanelDoor(500);
        expect(values.get('PANEL_DOOR')).toEqual({ pub: true, at: 500 });
        rememberPanelDoor(900);
        expect(values.get('PANEL_DOOR')).toEqual({ pub: true, at: 500 });
    });
});
