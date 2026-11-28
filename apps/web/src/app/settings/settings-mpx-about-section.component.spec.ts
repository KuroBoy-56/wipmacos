import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import es from '../../assets/i18n/es.json';
import en from '../../assets/i18n/en.json';
import pt from '../../assets/i18n/pt.json';
import fr from '../../assets/i18n/fr.json';
import { MPX_TERMS_SECTIONS, MpxTermsDialogComponent } from './mpx-terms-dialog.component';
import { SettingsMpxAboutSectionComponent } from './settings-mpx-about-section.component';

describe('SettingsMpxAboutSectionComponent', () => {
    let fixture: ComponentFixture<SettingsMpxAboutSectionComponent>;
    const open = jest.fn();

    beforeEach(async () => {
        open.mockClear();
        await TestBed.configureTestingModule({
            imports: [SettingsMpxAboutSectionComponent, TranslateModule.forRoot()],
            providers: [{ provide: MatDialog, useValue: { open } }],
        }).compileComponents();
        fixture = TestBed.createComponent(SettingsMpxAboutSectionComponent);
        fixture.componentRef.setInput('version', '1.8.5');
        fixture.detectChanges();
    });

    it('is the «about» section of Settings, with the version', () => {
        const el = fixture.nativeElement as HTMLElement;
        expect(el.querySelector('#about')).not.toBeNull();
        expect(el.textContent).toContain('1.8.5');
    });

    it('opens the terms card with the version', () => {
        (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-test-id="mpx-about-open"]')?.click();
        expect(open).toHaveBeenCalledWith(MpxTermsDialogComponent, expect.objectContaining({ data: { version: '1.8.5' } }));
    });
});

describe('MpxTermsDialogComponent', () => {
    it('shows the eight sections of the terms', async () => {
        await TestBed.configureTestingModule({
            imports: [MpxTermsDialogComponent, TranslateModule.forRoot()],
            providers: [{ provide: MAT_DIALOG_DATA, useValue: { version: '1.8.5' } }],
        }).compileComponents();
        const f = TestBed.createComponent(MpxTermsDialogComponent);
        f.detectChanges();
        const el = f.nativeElement as HTMLElement;
        expect(el.querySelectorAll('h3').length).toBe(MPX_TERMS_SECTIONS.length);
        expect(el.textContent).toContain('MPX Player 1.8.5');
    });

    it('has every text in Spanish, English, Portuguese and French', () => {
        const keys = ['ITEM', 'DESC', 'TITLE', 'SUBTITLE', 'INTRO', 'OPEN', 'CLOSE', ...MPX_TERMS_SECTIONS.flatMap((n) => [`H${n}`, `P${n}`])];
        for (const lang of [es, en, pt, fr] as Array<{ MPX: { ABOUT: Record<string, string> } }>) {
            for (const k of keys) expect(lang.MPX.ABOUT[k]?.length).toBeGreaterThan(1);
            // lo esencial: solo un reproductor y las denuncias al servidor que transmite
            expect(lang.MPX.ABOUT['P1']).toContain('MPX Player');
        }
        expect(es.MPX.ABOUT.P1).toContain('No incluye, aloja, vende, distribuye ni proporciona');
        expect(es.MPX.ABOUT.P6).toContain('directamente al proveedor o servidor que lo transmite');
    });
});
