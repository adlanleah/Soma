import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import {
  LucideLayoutDashboard,
  LucideBuilding2,
  LucideUsers,
  LucideMail,
  LucideActivity,
  LucideChartNoAxesCombined,
  LucideSettings,
  LucidePlus,
} from '@lucide/angular';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    LucideLayoutDashboard,
    LucideBuilding2,
    LucideUsers,
    LucideMail,
    LucideActivity,
    LucideChartNoAxesCombined,
    LucideSettings,
    LucidePlus,
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {}