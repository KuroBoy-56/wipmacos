import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { XtreamStore } from '@iptvnator/portal/xtream/data-access';
import { PROFILE_EXIT_MS, ProfileEnterService } from './profile-enter.component';

describe('ProfileEnterService', () => {
    const initialized = signal(false);
    const loading = signal(true);
    let header: HTMLElement;

    beforeEach(() => {
        jest.useFakeTimers();
        initialized.set(false);
        loading.set(true);
        // el avatar de la barra de arriba con perfiles (workspace-nf-header)
        header = document.createElement('header');
        header.className = 'nf-header nf-header--prof';
        header.innerHTML = '<span class="nf-avatar img"></span>';
        document.body.appendChild(header);
        (header.firstElementChild as HTMLElement).getBoundingClientRect = () => ({ left: 30, top: 12, width: 34, height: 34 }) as DOMRect;
        TestBed.configureTestingModule({
            providers: [{ provide: XtreamStore, useValue: { isContentInitialized: initialized, isLoadingContent: loading } }],
        });
    });

    afterEach(() => {
        header.remove();
        jest.useRealTimers();
    });

    it('waits for the catalog, then the avatar goes to the header one and the layer is removed', () => {
        const svc = TestBed.inject(ProfileEnterService);
        svc.begin('Ana', 'a.png', null);
        TestBed.tick();
        jest.advanceTimersByTime(6_000);
        // el catálogo todavía carga: sigue en el centro
        expect(svc.entering()?.name).toBe('Ana');
        expect(svc.leavingTo()).toBeNull();

        initialized.set(true);
        loading.set(false);
        TestBed.tick();
        jest.advanceTimersByTime(200);
        // listo: va al avatar de la barra y la capa sigue mientras se mueve
        expect(svc.leavingTo()).toEqual({ left: 30, top: 12, width: 34, height: 34 });
        expect(svc.entering()).not.toBeNull();

        jest.advanceTimersByTime(PROFILE_EXIT_MS + 50);
        expect(svc.entering()).toBeNull();
        expect(svc.leavingTo()).toBeNull();
    });

    it('leaves after 15 s even when the catalog never finishes', () => {
        const svc = TestBed.inject(ProfileEnterService);
        svc.begin('Ana', 'a.png', null);
        TestBed.tick();
        jest.advanceTimersByTime(15_000);
        expect(svc.leavingTo()).not.toBeNull();
        jest.advanceTimersByTime(PROFILE_EXIT_MS + 50);
        expect(svc.entering()).toBeNull();
    });

    it('without the header avatar it goes to the top left corner', () => {
        header.remove();
        initialized.set(true);
        loading.set(false);
        const svc = TestBed.inject(ProfileEnterService);
        svc.begin('Ana', 'a.png', null);
        TestBed.tick();
        jest.advanceTimersByTime(5_100);
        expect(svc.leavingTo()).toEqual({ left: 24, top: 14, width: 34, height: 34 });
    });
});
