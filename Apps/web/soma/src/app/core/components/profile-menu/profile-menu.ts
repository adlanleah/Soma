import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-profile-menu',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './profile-menu.html',
  styleUrl: './profile-menu.css',
})
export class ProfileMenu {
  private readonly auth = inject(AuthService);

  readonly user = this.auth.currentUser;

  readonly initials = computed(() => {
    const user = this.user();

    if (!user) return 'U';

    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`
      .toUpperCase();
  });

  readonly fullName = computed(() => {
    const user = this.user();

    return user ? `${user.firstName} ${user.lastName}` : 'User';
  });

  readonly roleLabel = computed(() =>
    this.user()?.role
      ?.replaceAll('_', ' ')
      .toLowerCase()
      .replace(/\b\w/g, letter => letter.toUpperCase()) ?? '',
  );

  logout(): void {
    this.auth.logout();
  }
}
