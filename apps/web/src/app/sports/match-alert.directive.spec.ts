import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import { AlertableEvent, MatchAlertsService } from '@iptvnator/services';
import { MatchAlertDirective } from './match-alert.directive';

@Component({
    standalone: true,
    imports: [MatchAlertDirective],
    template: `<div [appMatchAlert]="ev()"></div>`,
})
class HostComponent {
    readonly ev = signal<AlertableEvent>({ id: 1, h: 'A', a: 'B', s: 0 } as AlertableEvent);
}

describe('MatchAlertDirective', () => {
    const marked = new Set<string>();
    const open = jest.fn();

    function setup(startSec: number) {
        TestBed.configureTestingModule({
            imports: [HostComponent],
            providers: [
                { provide: MatchAlertsService, useValue: { on: () => true, isMarked: (id: string) => marked.has(id) } },
                { provide: MatDialog, useValue: { open } },
            ],
        });
        const fixture = TestBed.createComponent(HostComponent);
        fixture.componentInstance.ev.set({ id: 7, h: 'A', a: 'B', s: startSec } as AlertableEvent);
        fixture.detectChanges();
        const el = fixture.debugElement.query(By.directive(MatchAlertDirective));
        return { dir: el.injector.get(MatchAlertDirective), node: el.nativeElement as HTMLElement };
    }

    beforeEach(() => {
        marked.clear();
        open.mockReset();
    });

    it('offers the alert only before kick-off', () => {
        const now = Date.now();
        expect(setup(Math.floor(now / 1000) + 3600).dir.canAsk(now)).toBe(true);
    });

    it('a live match does not open «notify me» on right click', () => {
        const now = Date.now();
        const { dir, node } = setup(Math.floor(now / 1000) - 600);
        expect(dir.canAsk(now)).toBe(false);
        const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        node.dispatchEvent(ev);
        expect(open).not.toHaveBeenCalled();
        expect(ev.defaultPrevented).toBe(false);
    });

    it('a live match already marked can still remove its alert', () => {
        marked.add('7');
        const now = Date.now();
        expect(setup(Math.floor(now / 1000) - 600).dir.canAsk(now)).toBe(true);
    });
});
