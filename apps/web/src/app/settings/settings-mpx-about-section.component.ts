import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslateModule } from '@ngx-translate/core';
import { MpxTermsDialogComponent } from './mpx-terms-dialog.component';

/**
 * Ajustes › Acerca de (al final, como en Roku, las TV y el celular): la versión y «Ver términos», que abre los
 * términos y condiciones de MPX Player (MpxTermsDialogComponent).
 */
@Component({
    selector: 'app-settings-mpx-about-section',
    imports: [MatButtonModule, MatIconModule, TranslateModule],
    template: `
        <section class="settings-group" id="about" data-test-id="mpx-about">
            <header class="settings-group__header">
                <div class="settings-group__header-icon">
                    <mat-icon>info</mat-icon>
                </div>
                <div class="settings-group__header-text">
                    <h3>{{ 'MPX.ABOUT.ITEM' | translate }}</h3>
                    <p>{{ 'MPX.ABOUT.DESC' | translate }}</p>
                </div>
            </header>
            <div class="setting-item">
                <div class="setting-item__meta">
                    <h4>{{ 'MPX.ABOUT.TITLE' | translate }}</h4>
                    <p>MPX Player {{ version() }}</p>
                </div>
                <div class="setting-item__control">
                    <button mat-stroked-button type="button" (click)="open()" data-test-id="mpx-about-open">
                        <mat-icon>gavel</mat-icon>
                        {{ 'MPX.ABOUT.OPEN' | translate }}
                    </button>
                </div>
            </div>
        </section>
    `,
    styles: [':host { display: contents; }'],
})
export class SettingsMpxAboutSectionComponent {
    private readonly dialog = inject(MatDialog);
    readonly version = input<string | undefined>('');

    open(): void {
        this.dialog.open(MpxTermsDialogComponent, {
            data: { version: this.version() ?? '' },
            maxWidth: '92vw',
            maxHeight: '90vh',
            autoFocus: 'dialog',
        });
    }
}
