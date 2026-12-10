import { isPanelPublicDoor, setPanelPublicDoor } from '@iptvnator/shared/interfaces';
import { getDnsChoice } from '../services/smart-dns.service';
import { PANEL_DOOR, store } from '../services/store.service';

/** After this the hosting domain is tried first again, in case the block is over. */
export const PANEL_DOOR_RECHECK_MS = 6 * 60 * 60 * 1000;

/**
 * Door of the panel at start: the Cloudflare door when a DNS provider is chosen (a DNS change cannot get past a
 * block of the hosting's IP; Cloudflare can) or when it was the one that answered less than 6 h ago.
 */
export function startPanelDoor(now = Date.now()): boolean {
    const saved = store.get(PANEL_DOOR, null) as { pub?: unknown; at?: unknown } | null;
    const recent = saved?.pub === true && now - Number(saved.at) < PANEL_DOOR_RECHECK_MS;
    const pub = getDnsChoice() !== 'automatic' || recent;
    setPanelPublicDoor(pub);
    return pub;
}

/** Keeps the door that answered for the next start. */
export function rememberPanelDoor(now = Date.now()): void {
    const pub = isPanelPublicDoor();
    const saved = store.get(PANEL_DOOR, null) as { pub?: unknown; at?: unknown } | null;
    // a door that keeps answering keeps its date, so the domain is tried again 6 h later (and again 6 h after that)
    if (saved?.pub !== pub || now - Number(saved?.at) >= PANEL_DOOR_RECHECK_MS) store.set(PANEL_DOOR, { pub, at: now });
}
