import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild, afterNextRender } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * PIN de 4 números de un perfil (como la web player): se comprueba solo al escribir el cuarto número en el panel
 * (pin_check). «¿Olvidaste el PIN?» pide la contraseña de la línea (pin_reset). El PIN nunca se guarda en el equipo.
 */
@Component({
    selector: 'app-profile-pin',
    standalone: true,
    imports: [TranslatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="pf-modal" role="dialog" aria-modal="true" (click)="backdrop($event)" (keydown.escape)="closed.emit()">
            <div class="pf-card">
                @if (!forgot()) {
                    <h2>{{ title() }}</h2>
                    <div class="pf-pinbox">
                        @if (avatar()) {
                            <span class="pf-av"><img [src]="avatar()" alt="" /></span>
                        }
                        <input #pin class="pf-pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN" [disabled]="busy()" (input)="typed(pin)" />
                    </div>
                    <p class="pf-err" role="alert">{{ busy() ? ('MPX.PROFILES.CHECKING' | translate) : error() }}</p>
                    <div class="pf-actions spread">
                        <button type="button" class="pf-link" (click)="forgot.set(true); error.set('')">{{ 'MPX.PROFILES.PIN_FORGOT' | translate }}</button>
                        <button type="button" class="pf-btn" (click)="closed.emit()">{{ 'MPX.PROFILES.CANCEL' | translate }}</button>
                    </div>
                } @else {
                    <h2>{{ 'MPX.PROFILES.PIN_FORGOT' | translate }}</h2>
                    <p>{{ 'MPX.PROFILES.PIN_RESET_TEXT' | translate: { n: name() } }}</p>
                    <label class="pf-field">
                        <span>{{ 'MPX.PROFILES.PASSWORD' | translate }}</span>
                        <span class="pf-passbox">
                            <input #pass class="pf-input" [type]="showPass() ? 'text' : 'password'" autocomplete="current-password" (keydown.enter)="reset(pass.value)" />
                            <button type="button" class="pf-eye" [attr.aria-pressed]="showPass()"
                                [attr.aria-label]="(showPass() ? 'MPX.LOGIN.HIDE_PASSWORD' : 'MPX.LOGIN.SHOW_PASSWORD') | translate"
                                (mousedown)="$event.preventDefault()" (click)="showPass.set(!showPass())">
                                @if (showPass()) {
                                    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.44-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>
                                } @else {
                                    <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>
                                }
                            </button>
                        </span>
                    </label>
                    <p class="pf-err" role="alert">{{ error() }}</p>
                    <div class="pf-actions">
                        <button type="button" class="pf-btn pf-btn-main" [disabled]="busy()" (click)="reset(pass.value)">{{ 'MPX.PROFILES.PIN_REMOVE' | translate }}</button>
                        <button type="button" class="pf-btn" (click)="closed.emit()">{{ 'MPX.PROFILES.CANCEL' | translate }}</button>
                    </div>
                }
            </div>
        </div>
    `,
})
export class ProfilePinComponent {
    readonly title = input.required<string>();
    readonly name = input('');
    readonly avatar = input('');
    /** comprueba el PIN: devuelve el error para mostrar, o '' si está bien */
    readonly check = input.required<(pin: string) => Promise<string>>();
    /** quita el PIN con la contraseña de la línea: devuelve el error, o '' */
    readonly resetWith = input.required<(pass: string) => Promise<string>>();
    readonly closed = output<void>();

    protected readonly busy = signal(false);
    protected readonly error = signal('');
    protected readonly forgot = signal(false);
    /** el ojito de la contraseña de la línea: la muestra y la vuelve a ocultar */
    protected readonly showPass = signal(false);
    private readonly pin = viewChild<ElementRef<HTMLInputElement>>('pin');

    constructor() {
        afterNextRender(() => this.pin()?.nativeElement.focus());
    }

    protected backdrop(e: MouseEvent): void {
        if (e.target === e.currentTarget) this.closed.emit();
    }

    protected async typed(el: HTMLInputElement): Promise<void> {
        el.value = el.value.replace(/\D+/g, '').slice(0, 4);
        if (el.value.length < 4 || this.busy()) return;
        this.busy.set(true);
        const err = await this.check()(el.value);
        this.busy.set(false);
        if (!err) return;
        this.error.set(err);
        el.value = '';
        setTimeout(() => el.focus());
    }

    protected async reset(pass: string): Promise<void> {
        if (!pass || this.busy()) return;
        this.busy.set(true);
        const err = await this.resetWith()(pass);
        this.busy.set(false);
        if (err) this.error.set(err);
    }
}
