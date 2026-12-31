import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LucideMenu, LucideX } from '@lucide/angular';

import { ProfileMenu } from '../../../core/components/profile-menu/profile-menu';
import { Sidebar } from '../components/sidebar/sidebar';

@Component({
  selector: 'app-super-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    ProfileMenu,
    Sidebar,
    LucideMenu,
    LucideX,
  ],
  templateUrl: './super-admin-layout.html',
})
export class SuperAdminLayout {
  readonly sidebarOpen = signal(false);

  toggleSidebar(): void {
    this.sidebarOpen.update(open => !open);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }
}