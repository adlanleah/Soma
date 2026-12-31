import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideUserCircle, LucideGraduationCap, LucideSchool, LucideTrendingUp, LucidePlus, LucideArrowRight, LucideMoreHorizontal, LucideBookOpen }  from '@lucide/angular';

@Component({
  selector: 'app-dashboard',
  imports: [CommonModule, RouterLink, LucideSchool, LucidePlus, LucideArrowRight],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard {
  // Icons for the template
  readonly icons = { LucideUserCircle, LucideGraduationCap, LucideSchool, LucideTrendingUp, LucidePlus, LucideArrowRight, LucideMoreHorizontal, LucideBookOpen };

  stats = signal([
  { title: "Total Teachers", value: "24", change: "+2 this month", icon: LucideUserCircle, color: "text-primary", bgColor: "bg-primary/10" },
  { title: "Total Students", value: "486", change: "+45 this month", icon: LucideGraduationCap, color: "text-accent", bgColor: "bg-accent/10" },
  { title: "Active Classes", value: "32", change: "8 subjects", icon: LucideSchool, color: "text-primary", bgColor: "bg-primary/10" },
  { title: "Avg. Performance", value: "78%", change: "+5% vs last term", icon: LucideTrendingUp, color: "text-accent", bgColor: "bg-accent/10" },
]);

  recentUsers = signal([
    { id: 1, name: "Sarah Mitchell", role: "Teacher", email: "s.mitchell@school.edu", status: "active", joined: "2 days ago" },
    { id: 2, name: "Michael Chen", role: "Student", email: "m.chen@school.edu", status: "active", joined: "3 days ago" },
    { id: 3, name: "Emily Parker", role: "Parent", email: "e.parker@email.com", status: "pending", joined: "5 days ago" },
  ]);

  classes = signal([
    { id: 1, name: "Grade 5A - Mathematics", teacher: "John Smith", students: 28, avgScore: 82 },
    { id: 2, name: "Grade 6B - Science", teacher: "Sarah Mitchell", students: 25, avgScore: 78 },
  ]);
}
