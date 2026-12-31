import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import {
  LucideBuilding2,
  LucideRefreshCw,
  LucideSearch,
  LucideChevronLeft,
  LucideChevronRight,
} from '@lucide/angular';

import { environment } from '../../../../environments/environment';

type SchoolStatus =
  | 'ACTIVE'
  | 'PENDING'
  | 'SUSPENDED'
  | 'PAUSED'
  | 'DELETED';

type StatusFilter = 'ALL' | SchoolStatus;
type SortOption = 'newest' | 'oldest' | 'name-asc' | 'name-desc';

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
  country: string;
  city: string;
  address: string;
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

@Component({
  selector: 'app-schools',
  standalone: true,
  imports: [
    LucideBuilding2,
    LucideRefreshCw,
    LucideSearch,
    LucideChevronLeft,
    LucideChevronRight,
  ],
  templateUrl: './schools.html',
  styleUrl: './schools.css',
})
export class Schools implements OnInit {
  private readonly router = inject(Router);
  private readonly http = inject(HttpClient);

  private readonly apiUrl = environment.apiUrl.replace(/\/+$/, '');

  // State
  readonly schools = signal<School[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly statusFilter = signal<StatusFilter>('ALL');
  readonly planFilter = signal('ALL');
  readonly sortOption = signal<SortOption>('newest');

  readonly currentPage = signal(1);
  readonly pageSize = 10;

  // Display lookups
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

  // Available subscription plans
  readonly availablePlans = computed(() => [
    ...new Set(this.schools().map(school => school.plan).filter(Boolean)),
  ].sort());

  readonly activeSchools = computed(
  () => this.schools().filter(school => school.status === 'ACTIVE').length,
);

readonly pendingSchools = computed(
  () => this.schools().filter(school => school.status === 'PENDING').length,
);

readonly pausedOrSuspendedSchools = computed(
  () => this.schools().filter(
    school => school.status === 'PAUSED' || school.status === 'SUSPENDED',
  ).length,
);

  // Search, filter and sort
  readonly filteredSchools = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const status = this.statusFilter();
    const plan = this.planFilter();

    const result = this.schools().filter(school => {
      const matchesSearch =
        !search ||
        school.name.toLowerCase().includes(search) ||
        school.schoolCode.toLowerCase().includes(search);

      const matchesStatus =
        status === 'ALL' || school.status === status;

      const matchesPlan =
        plan === 'ALL' || school.plan === plan;

      return matchesSearch && matchesStatus && matchesPlan;
    });

    return result.sort((a, b) => {
      switch (this.sortOption()) {
        case 'oldest':
          return (
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
          );

        case 'name-asc':
          return a.name.localeCompare(b.name);

        case 'name-desc':
          return b.name.localeCompare(a.name);

        case 'newest':
        default:
          return (
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
          );
      }
    });
  });

  // Pagination
  readonly totalSchools = computed(() => this.filteredSchools().length);

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalSchools() / this.pageSize)),
  );

  readonly paginatedSchools = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;

    return this.filteredSchools().slice(
      start,
      start + this.pageSize,
    );
  });

  readonly firstVisible = computed(() =>
    this.totalSchools() === 0
      ? 0
      : (this.currentPage() - 1) * this.pageSize + 1,
  );

  readonly lastVisible = computed(() =>
    Math.min(
      this.currentPage() * this.pageSize,
      this.totalSchools(),
    ),
  );

  // Lifecycle
  ngOnInit(): void {
    this.loadSchools();
  }

  // API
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

        this.schools.set(records.map(school => this.toSchool(school)));

        this.currentPage.set(1);
        this.isLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        console.error('Schools retrieval failed:', error);

        this.errorMessage.set(
          this.describeError(error),
        );

        this.isLoading.set(false);
      },
    });
  }

  // Search and filters
  setSearch(value: string): void {
    this.searchTerm.set(value);
    this.currentPage.set(1);
  }

  setStatusFilter(value: StatusFilter): void {
    this.statusFilter.set(value);
    this.currentPage.set(1);
  }

  setPlanFilter(value: string): void {
    this.planFilter.set(value);
    this.currentPage.set(1);
  }

  setSortOption(value: SortOption): void {
    this.sortOption.set(value);
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchTerm.set('');
    this.statusFilter.set('ALL');
    this.planFilter.set('ALL');
    this.sortOption.set('newest');
    this.currentPage.set(1);
  }

  // Pagination controls
  previousPage(): void {
    this.currentPage.update(page => Math.max(1, page - 1));
  }

  nextPage(): void {
    this.currentPage.update(page =>
      Math.min(this.totalPages(), page + 1),
    );
  }

  // Helpers
  private toSchool(school: SchoolApi): School {
    const created = school.createdAt
      ? new Date(school.createdAt)
      : null;

    const valid =
      created !== null && !Number.isNaN(created.getTime());

    return {
      id: school.id,
      name: school.name,
      schoolCode: school.schoolCode,
      country: school.country,
      city: school.city,
      address: school.address,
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

  private describeError(error: HttpErrorResponse): string {
    if (error.status === 0) {
      return 'Cannot connect to the Soma API.';
    }

    if (error.status === 401) {
      return 'Your session has expired. Please sign in again.';
    }

    if (error.status === 403) {
      return 'You do not have permission to view registered schools.';
    }

    const body = error.error as {
      message?: string | string[];
    } | null;

    const message = body?.message;

    return Array.isArray(message)
      ? message.join(', ')
      : message || 'Failed to retrieve registered schools.';
  }

  // Navigation
  openSchool(schoolId: string): void {
  this.router.navigate(['/superadmin/schools', schoolId]);
}
}
