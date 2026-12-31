import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import {
  LucideBookOpen,
  LucideClock,
  LucideEye,
  LucideEyeOff,
  LucideUsers,
} from '@lucide/angular';
import { AuthService } from '../../../core/services/auth.service';

type LoginField = 'schoolCode' | 'identifier' | 'password';

@Component({
  selector: 'app-login',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    LucideBookOpen,
    LucideClock,
    LucideEye,
    LucideEyeOff,
    LucideUsers,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Platform Super Admin login: no school code, email only. */
  readonly isSuperAdmin = this.route.snapshot.data['superAdmin'] === true;

  readonly sessionExpired =
    this.route.snapshot.queryParamMap.get('expired') === '1';

  readonly year = new Date().getFullYear();

  // UI state
  readonly showPassword = signal(false);
  readonly isLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  /**
   * School users sign in with an email, a phone number or a student code,
   * so this is NOT an email field for them. Super Admins use email only.
   */
  readonly loginForm = new FormGroup({
    schoolCode: new FormControl(
      '',
      this.isSuperAdmin ? [] : [Validators.required],
    ),
    identifier: new FormControl(
      '',
      this.isSuperAdmin
        ? [Validators.required, Validators.email]
        : [Validators.required],
    ),
    password: new FormControl('', [Validators.required]),
  });

  isInvalid(field: LoginField): boolean {
    const control = this.loginForm.controls[field];
    return control.invalid && control.touched;
  }

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const { schoolCode, identifier, password } = this.loginForm.getRawValue();

    try {
      if (this.isSuperAdmin) {
        await this.auth.superAdminLogin(
          identifier!.trim().toLowerCase(),
          password!,
        );
      } else {
        await this.auth.login(
          schoolCode!.trim().toUpperCase(),
          this.normaliseIdentifier(identifier!),
          password!,
        );
      }

      // AuthService picks the destination from the real backend role.
      await this.router.navigateByUrl(this.auth.homeRoute());
    } catch (err: unknown) {
      this.errorMessage.set(this.toMessage(err));
    } finally {
      this.isLoading.set(false);
    }
  }

  /** Emails are lower-case; student codes (PREFIX-XXXX-XXXX) are upper-case. Phones are unaffected. */
  private normaliseIdentifier(raw: string): string {
    const value = raw.trim();
    return value.includes('@') ? value.toLowerCase() : value.toUpperCase();
  }

  private toMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 429) {
        return 'Too many attempts. Please wait a minute and try again.';
      }

      if (err.status === 401) {
        return this.isSuperAdmin
          ? 'The email or password is incorrect. Please check your details and try again.'
          : "That school code, sign-in detail or password isn't right. Please check them and try again.";
      }

      if (err.status === 0) {
        return "We can't reach Soma right now. Check your internet connection and try again.";
      }
    }

    return 'Something went wrong on our side. Please try again in a moment.';
  }
}
