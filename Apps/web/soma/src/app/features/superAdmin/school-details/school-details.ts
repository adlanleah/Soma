
import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';

import {
  LucideArrowLeft,
  LucideRefreshCw,
} from '@lucide/angular';

import { environment } from '../../../../environments/environment';

type SchoolStatus =
  | 'ACTIVE'
  | 'PENDING'
  | 'SUSPENDED'
  | 'PAUSED'
  | 'DELETED';

interface SchoolDetailsData {
  id: string;
  name: string;
  schoolCode: string;
  country: string;
  city: string;
  address: string;
  phone: string;
  website: string | null;
  plan: string;
  status: SchoolStatus;
  createdAt: string;
}

interface PrincipalData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  adminLevel: string;
  title: string | null;
}

interface UserCounts {
  students: number;
  teachers: number;
  parents: number;
  admins: number;
  total: number;
}

interface SchoolDetailsResponse {
  school: SchoolDetailsData;
  principal: PrincipalData | null;
  principalIssue: string | null;
  tenantDatabase: {
    available: boolean;
  };
  userCounts: UserCounts | null;
}

@Component({
  selector: 'app-school-details',
  standalone: true,
  imports: [
    LucideArrowLeft,
    LucideRefreshCw,
  ],
  templateUrl: './school-details.html',
  styleUrl: './school-details.css',
})
export class SchoolDetails implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private readonly apiUrl = environment.apiUrl.replace(/\/+$/, '');

  // State
  readonly school = signal<SchoolDetailsData | null>(null);
  readonly principal = signal<PrincipalData | null>(null);
  readonly principalIssue = signal<string | null>(null);
  readonly tenantAvailable = signal(false);
  readonly userCounts = signal<UserCounts | null>(null);

  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  // Lifecycle
  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const schoolId = params.get('id');

      if (!schoolId) {
        this.errorMessage.set('No school ID was provided.');
        return;
      }

      this.loadSchool(schoolId);
    });
  }

  // API
  loadSchool(schoolId?: string): void {
    const id = schoolId ?? this.route.snapshot.paramMap.get('id');

    if (!id) {
      this.errorMessage.set('No school ID was provided.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.http
      .get<SchoolDetailsResponse>(`${this.apiUrl}/schools/${id}`)
      .subscribe({
        next: response => {
          this.school.set(response.school);
          this.principal.set(response.principal);
          this.principalIssue.set(response.principalIssue);
          this.tenantAvailable.set(
            response.tenantDatabase.available,
          );
          this.userCounts.set(response.userCounts);

          this.isLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          console.error('School details retrieval failed:', error);

          this.errorMessage.set(this.describeError(error));
          this.isLoading.set(false);
        },
      });
  }

  // Navigation
  goBack(): void {
    this.router.navigate(['/superadmin/schools']);
  }

  // Display helpers
  formatDate(value: string): string {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return 'Date unavailable';
    }

    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  getStatusLabel(status: SchoolStatus): string {
    const labels: Record<SchoolStatus, string> = {
      ACTIVE: 'Active',
      PENDING: 'Pending',
      SUSPENDED: 'Suspended',
      PAUSED: 'Paused',
      DELETED: 'Deleted',
    };

    return labels[status];
  }

  getStatusBadge(status: SchoolStatus): string {
    const badges: Record<SchoolStatus, string> = {
      ACTIVE: 'bg-success/10 text-success',
      PENDING: 'bg-warning/10 text-warning',
      SUSPENDED: 'bg-error/10 text-error',
      PAUSED: 'bg-info/10 text-info',
      DELETED: 'bg-base-300 text-base-content/60',
    };

    return badges[status];
  }

  // Error handling
  private describeError(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'Cannot connect to the Soma API.';
    }

    if (error.status === 401) {
      return 'Your session has expired. Please sign in again.';
    }

    if (error.status === 403) {
      return 'You do not have permission to view this school.';
    }

    if (error.status === 404) {
      return 'The requested school could not be found.';
    }

    const body = error.error as {
      message?: string | string[];
    } | null;

    const message = body?.message;

    return Array.isArray(message)
      ? message.join(', ')
      : message || 'Failed to retrieve school details.';
  }
}
