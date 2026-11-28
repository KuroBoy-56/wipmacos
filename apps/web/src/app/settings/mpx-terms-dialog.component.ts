import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { TranslateModule } from '@ngx-translate/core';

/** los ocho apartados de MPX.ABOUT (H1…H8 y P1…P8 en es / en / pt / fr) */
export const MPX_TERMS_SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

/**
 * Ajustes › Acerca de › Términos y condiciones: MPX Player es solo un reproductor (no da listas ni contenido), cada
 * distribuidor responde por lo que transmite y las denuncias van al servidor que lo transmite. El mismo texto que en
 * Roku, las TV y el celular.
 */
@Component({
    selector: 'app-mpx-terms-dialog',
    imports: [MatButtonModule, MatDialogModule, TranslateModule],
    template: `
        <h2 mat-dialog-title>{{ 'MPX.ABOUT.TITLE' | translate }}</h2>
        <mat-dialog-content class="mpx-terms" data-test-id="mpx-terms">
            <p class="mpx-terms__sub">{{ 'MPX.ABOUT.SUBTITLE' | translate }}</p>
            <p>{{ 'MPX.ABOUT.INTRO' | translate }}</p>
            @for (n of sections; track n) {
                <h3>{{ 'MPX.ABOUT.H' + n | translate }}</h3>
                <p>{{ 'MPX.ABOUT.P' + n | translate }}</p>
            }
            <p class="mpx-terms__ver">MPX Player {{ data.version }}</p>
        </mat-dialog-content>
        <mat-dialog-actions align="end">
            <button mat-flat-button mat-dialog-close cdkFocusInitial>
                {{ 'MPX.ABOUT.CLOSE' | translate }}
            </button>
        </mat-dialog-actions>
    `,
    styles: [
        `
            .mpx-terms {
                max-width: 720px;
                line-height: 1.55;
            }
            .mpx-terms h3 {
                margin: 18px 0 4px;
                font-size: 15px;
                font-weight: 700;
            }
            .mpx-terms p {
                margin: 0 0 8px;
                opacity: 0.88;
            }
            .mpx-terms__sub {
                font-weight: 600;
            }
            .mpx-terms__ver {
                margin-top: 16px !important;
                font-size: 12px;
                opacity: 0.6 !important;
            }
        `,
    ],
})
export class MpxTermsDialogComponent {
    readonly data = inject<{ version: string }>(MAT_DIALOG_DATA);
    readonly sections = MPX_TERMS_SECTIONS;
}
