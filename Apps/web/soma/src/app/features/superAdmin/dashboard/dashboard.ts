import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';

import {
  LucideActivity,
  LucideArrowRight,
  LucideBuilding,
  LucideGlobe,
  LucideGraduationCap,
  LucideHeart,
  LucidePlus,
  LucideRefreshCw,
  LucideShield,
  LucideUsers,
} from '@lucide/angular';

import { environment } from '../../../../environments/environment';

type SchoolStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'PAUSED' | 'DELETED';
type StatIcon = 'schools' | 'students' | 'teachers' | 'parents' | 'admins';
type SchoolAction = 'pause' | 'reactivate';

interface SchoolApi {
  id: string;
  name: string;
  schoolCode: string;
  country: string;
  city: string;
  address: string;
  plan: string;
  status: SchoolStatus;
  createdAt: string;
}

interface School {
  id: string;
  name: string;
  schoolCode: string;
  location: string;
  plan: string;
  status: SchoolStatus;
  createdAt: string;
  registeredAt: string;
}

type SchoolsResponse =
  | SchoolApi[]
  | { data: SchoolApi[] }
  | { schools: SchoolApi[] };

interface SchoolActionResponse {
  id: string;
  name: string;
  schoolCode: string;
  status: SchoolStatus;
  message: string;
}

interface DashboardSummary {
  schoolsSigned: number;
  activeSchools: number;
  pendingSchools: number;
  suspendedSchools: number;
  pausedSchools: number;
  students: number;
  teachers: number;
  parents: number;
  admins: number;
  unavailableSchoolDatabases: number;
}

interface Stat {
  title: string;
  /** null while loading (renders a skeleton). */
  value: string | null;
  note: string;
  icon: StatIcon;
  /** Tailwind classes for the icon tile. Kept as full strings so Tailwind can see them. */
  tone: string;
}

interface PendingAction {
  school: School;
  action: SchoolAction;
}

interface ServiceHealth {
  name: string;
  detail: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    LucideActivity,
    LucideArrowRight,
    LucideBuilding,
    LucideGlobe,
    LucideGraduationCap,
    LucideHeart,
    LucidePlus,
    LucideRefreshCw,
    LucideShield,
    LucideUsers,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly http = inject(HttpClient);

  // The auth interceptor attaches the access token, so no manual headers here.
  private readonly apiUrl = environment.apiUrl.replace(/\/+$/, '');

  /** How many schools the dashboard list shows before "View all". */
  private readonly recentLimit = 6;

  // ---- State ---------------------------------------------------------------

  readonly schools = signal<School[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly summary = signal<DashboardSummary | null>(null);
  readonly summaryLoading = signal(false);
  readonly summaryFailed = signal(false);

  readonly pendingAction = signal<PendingAction | null>(null);
  readonly actionInProgress = signal<string | null>(null);
  readonly actionMessage = signal('');
  readonly actionError = signal('');

  // ---- Display lookups -----------------------------------------------------

  readonly statusLabel: Record<SchoolStatus, string> = {
    ACTIVE: 'Active',
    PENDING: 'Pending',
    SUSPENDED: 'Suspended',
    PAUSED: 'Paused',
    DELETED: 'Deleted',
  };

  readonly statusBadge: Record<SchoolStatus, string> = {
    ACTIVE: 'bg-success/10 text-success',
    PENDING: 'bg-warning/10 text-warning',
    SUSPENDED: 'bg-error/10 text-error',
    PAUSED: 'bg-info/10 text-info',
    DELETED: 'bg-base-300 text-base-content/60',
  };

  /** Not wired to real checks yet, so we say so instead of showing green ticks. */
  readonly systemHealth: ServiceHealth[] = [
    { name: 'API gateway', detail: 'Health check not connected' },
    { name: 'Database', detail: 'Health check not connected' },
    { name: 'AI processing', detail: 'Health check not connected' },
    { name: 'File storage', detail: 'Health check not connected' },
  ];

  // ---- Derived state -------------------------------------------------------

  private readonly counts = computed(() => {
    const list = this.schools();
    const count = (status: SchoolStatus) =>
      list.filter(school => school.status === status).length;

    return {
      pending: count('PENDING'),
      inactive: count('SUSPENDED') + count('PAUSED'),
    };
  });

  readonly recentSchools = computed(() =>
    this.schools().slice(0, this.recentLimit),
  );

  readonly hiddenSchoolCount = computed(() =>
    Math.max(0, this.schools().length - this.recentLimit),
  );

  readonly pendingCount = computed(
    () => this.summary()?.pendingSchools ?? this.counts().pending,
  );

  readonly stats = computed<Stat[]>(() => {
    const data = this.summary();
    const loading = this.summaryLoading() && !data;

    const format = (value: number | undefined): string | null => {
      if (value !== undefined) return value.toLocaleString();
      return loading ? null : '—';
    };

    const inactive = (data?.suspendedSchools ?? 0) + (data?.pausedSchools ?? 0);
    const schoolNote = data
      ? `${data.activeSchools} active` +
        (data.pendingSchools ? ` · ${data.pendingSchools} pending` : '') +
        (inactive ? ` · ${inactive} inactive` : '')
      : 'Registered on Soma';

    return [
      {
        title: 'Schools',
        value: format(data?.schoolsSigned),
        note: schoolNote,
        icon: 'schools',
        tone: 'bg-primary/10 text-primary',
      },
      {
        title: 'Students',
        value: format(data?.students),
        note: 'Across all schools',
        icon: 'students',
        tone: 'bg-accent/10 text-accent',
      },
      {
        title: 'Teachers',
        value: format(data?.teachers),
        note: 'Across all schools',
        icon: 'teachers',
        tone: 'bg-primary/10 text-primary',
      },
      {
        title: 'Parents',
        value: format(data?.parents),
        note: 'Across all schools',
        icon: 'parents',
        tone: 'bg-accent/10 text-accent',
      },
      {
        title: 'Administrators',
        value: format(data?.admins),
        note: 'School administrators',
        icon: 'admins',
        tone: 'bg-primary/10 text-primary',
      },
    ];
  });

  // ---- Lifecycle -----------------------------------------------------------

  ngOnInit(): void {
    this.loadSchools();
    this.loadDashboardSummary();
  }

  // ---- Data loading --------------------------------------------------------

  loadSchools(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.http.get<SchoolsResponse>(`${this.apiUrl}/schools`).subscribe({
      next: response => {
        const records = Array.isArray(response)
          ? response
          : 'schools' in response
            ? response.schools
            : response.data;

        this.schools.set(
          records
            .map(school => this.toSchool(school))
            .sort(
              (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            ),
        );
        this.isLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('Dashboard school retrieval failed:', error);
        this.isLoading.set(false);
        this.errorMessage.set(
          this.describeError(
            error,
            'Failed to retrieve registered schools.',
            'You do not have permission to view registered schools.',
          ),
        );
      },
    });
  }

  loadDashboardSummary(): void {
    this.summaryLoading.set(true);
    this.summaryFailed.set(false);

    this.http
      .get<DashboardSummary>(`${this.apiUrl}/schools/dashboard/summary`)
      .subscribe({
        next: response => {
          this.summary.set(response);
          this.summaryLoading.set(false);
        },
        error: (error: HttpErrorResponse) => {
          console.error('Dashboard summary retrieval failed:', error);
          this.summaryLoading.set(false);
          this.summaryFailed.set(true);
        },
      });
  }

  refresh(): void {
    this.loadSchools();
    this.loadDashboardSummary();
  }

  // ---- School actions ------------------------------------------------------

  /** Reactivation is offered for any school that is switched off, not only PAUSED.
   *  The API stays the authority on which transitions are allowed. */
  canPause(school: School): boolean {
    return school.status === 'ACTIVE';
  }

  canReactivate(school: School): boolean {
    return school.status === 'PAUSED' || school.status === 'SUSPENDED';
  }

  requestAction(school: School, action: SchoolAction): void {
    if (this.actionInProgress()) return;
    this.pendingAction.set({ school, action });
  }

  cancelAction(): void {
    if (this.actionInProgress()) return;
    this.pendingAction.set(null);
  }

  confirmAction(): void {
    const pending = this.pendingAction();
    if (!pending || this.actionInProgress()) return;

    this.changeSchoolStatus(pending.school, pending.action);
  }

  private changeSchoolStatus(school: School, action: SchoolAction): void {
    this.actionInProgress.set(school.id);
    this.actionMessage.set('');
    this.actionError.set('');

    this.http
      .patch<SchoolActionResponse>(
        `${this.apiUrl}/schools/${encodeURIComponent(school.id)}/${action}`,
        {},
      )
      .subscribe({
        next: response => {
          this.schools.update(current =>
            current.map(item =>
              item.id === response.id
                ? { ...item, status: response.status }
                : item,
            ),
          );

          this.actionMessage.set(response.message);
          this.actionInProgress.set(null);
          this.pendingAction.set(null);
          this.loadDashboardSummary();
        },
        error: (error: HttpErrorResponse) => {
          console.error(`School ${action} failed:`, error);

          this.actionError.set(
            this.describeError(
              error,
              `Failed to ${action} school.`,
              'Only Super Admins can perform this action.',
            ),
          );
          this.actionInProgress.set(null);
          this.pendingAction.set(null);
        },
      });
  }

  // ---- Helpers -------------------------------------------------------------

  private toSchool(school: SchoolApi): School {
    const created = school.createdAt ? new Date(school.createdAt) : null;
    const valid = created !== null && !Number.isNaN(created.getTime());

    return {
      id: school.id,
      name: school.name,
      schoolCode: school.schoolCode,
      location:
        [school.city, school.country].filter(Boolean).join(', ') ||
        'Location not set',
      plan: school.plan,
      status: school.status,
      createdAt: school.createdAt,
      registeredAt: valid
        ? created.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : 'Date unavailable',
    };
  }

  private describeError(
    error: HttpErrorResponse,
    fallback: string,
    forbidden: string,
  ): string {
    if (error.status === 0) return 'Cannot connect to the Soma API.';
    if (error.status === 401) return 'Your session has expired. Please sign in again.';
    if (error.status === 403) return forbidden;

    const body = error.error as { message?: string | string[] } | null;
    const message = body?.message;

    return Array.isArray(message) ? message.join(', ') : message || fallback;
  }
}
