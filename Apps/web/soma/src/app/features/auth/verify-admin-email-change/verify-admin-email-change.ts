import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';

import { environment } from '../../../../environments/environment';

interface VerifyAdminEmailChangeResponse {
  message: string;
  oldEmail: string;
  newEmail: string;
  schoolCode: string;
}

@Component({
  selector: 'app-verify-admin-email-change',
  standalone: true,
  imports: [],
  templateUrl: './verify-admin-email-change.html',
  styleUrl: './verify-admin-email-change.css',
})
export class VerifyAdminEmailChange {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);

  readonly loading = signal(true);
  readonly success = signal(false);
  readonly message = signal('Verifying your email address...');
  readonly oldEmail = signal('');
  readonly newEmail = signal('');

  constructor() {
    this.verifyEmailChange();
  }

  private verifyEmailChange(): void {
    const schoolCode = this.route.snapshot.queryParamMap.get('schoolCode');
    const token = this.route.snapshot.queryParamMap.get('token');

    if (!schoolCode || !token) {
      this.loading.set(false);
      this.message.set(
        'This verification link is incomplete. Please request a new email change.',
      );
      return;
    }

    this.http
      .post<VerifyAdminEmailChangeResponse>(
        `${environment.apiUrl}/schools/verify-admin-email-change`,
        { schoolCode, token },
      )
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          this.success.set(true);
          this.oldEmail.set(response.oldEmail);
          this.newEmail.set(response.newEmail);
          this.message.set(response.message);
        },
        error: (error) => {
          this.success.set(false);
          this.message.set(
            error.error?.message ??
              'We could not verify this email change. The link may have expired or already been used.',
          );
        },
      });
  }

  goToLogin(): void {
    void this.router.navigate(['/login']);
  }
}
