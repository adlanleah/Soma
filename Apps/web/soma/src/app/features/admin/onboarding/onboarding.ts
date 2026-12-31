import { Component, signal, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import {
  LucideUsers, LucideGraduationCap, LucideBookOpen, LucideUserPlus,
  LucideUpload, LucideMail, LucideCheck, LucideX, LucideArrowLeft, LucideSearch
} from '@lucide/angular';

type UserRole = 'student' | 'teacher' | 'parent';

interface OnboardedUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  grade?: string;
  subjects?: string[];
  linkedStudent?: string;
  status: 'active' | 'pending';
}

@Component({
  selector: 'app-onboarding',
  imports: [LucideUsers, LucideGraduationCap, LucideBookOpen, LucideUserPlus, LucideMail, LucideCheck, LucideArrowLeft, RouterLink, ReactiveFormsModule],
  templateUrl: './onboarding.html',
  styleUrl: './onboarding.css',
})
export class Onboarding {
  private router = inject(Router);

  // Icons
  readonly UsersIcon = LucideUsers;
  readonly GraduationCapIcon = LucideGraduationCap;
  readonly BookOpenIcon = LucideBookOpen;
  readonly UserPlusIcon = LucideUserPlus;
  readonly UploadIcon = LucideUpload;
  readonly MailIcon = LucideMail;
  readonly CheckIcon = LucideCheck;
  readonly XIcon = LucideX;
  readonly ArrowLeftIcon = LucideArrowLeft;
  readonly SearchIcon = LucideSearch;

  // State
  activeTab = signal<UserRole>('student');
  isSubmitting = signal(false);
  successMessage = signal('');
  searchQuery = signal('');

  // Mock school info (would come from auth/store in real app)
  readonly schoolName = 'Namagunga Girls School';
  readonly schoolCode = 'NAMA-4821';
  readonly schoolEmailPrefix = 'namagunga';

  readonly grades = [
    'Senior 1', 'Senior 2', 'Senior 3', 'Senior 4', 'Senior 5', 'Senior 6',
    'Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6', 'Primary 7'
  ];

  readonly subjects = [
    'Mathematics', 'Physics', 'Chemistry', 'Biology', 'English',
    'History', 'Geography', 'Art', 'Computer Science', 'Physical Education'
  ];

  readonly ageGroups = [
    { value: '6-10', label: 'Ages 6-10 (Primary)' },
    { value: '11-13', label: 'Ages 11-13 (Middle)' },
    { value: '14-16', label: 'Ages 14-16 (High School)' },
    { value: '17-18', label: 'Ages 17-18 (Senior)' },
  ];

  // Mock existing users
  onboardedUsers = signal<OnboardedUser[]>([
    { id: 1, name: 'Alice Nakato', email: 'alice.nakato@namagunga.uglearner.com', role: 'student', grade: 'Senior 2', status: 'active' },
    { id: 2, name: 'Mr. John Okello', email: 'john.okello@namagunga.uglearner.com', role: 'teacher', subjects: ['Mathematics', 'Physics'], status: 'active' },
    { id: 3, name: 'Grace Nantume', email: 'grace.nantume@namagunga.uglearner.com', role: 'parent', linkedStudent: 'Alice Nakato', status: 'pending' },
  ]);

  // Student Form
  studentForm = new FormGroup({
    firstName: new FormControl('', [Validators.required]),
    lastName: new FormControl('', [Validators.required]),
    grade: new FormControl('', [Validators.required]),
    ageGroup: new FormControl('', [Validators.required]),
    parentEmail: new FormControl('', [Validators.email]),
  });

  // Teacher Form
  teacherForm = new FormGroup({
    firstName: new FormControl('', [Validators.required]),
    lastName: new FormControl('', [Validators.required]),
    subjects: new FormGroup(
      this.subjects.reduce((acc, s) => ({ ...acc, [s]: new FormControl(false) }), {} as Record<string, FormControl>)
    ),
    grades: new FormControl<string[]>([], [Validators.required]),
  });

  // Parent Form
  parentForm = new FormGroup({
    firstName: new FormControl('', [Validators.required]),
    lastName: new FormControl('', [Validators.required]),
    email: new FormControl('', [Validators.required, Validators.email]),
    studentCode: new FormControl('', [Validators.required]),
  });

  // Email generation
  generateEmail(firstName: string, lastName: string): string {
    const first = firstName.toLowerCase().replace(/[^a-z]/g, '');
    const last = lastName.toLowerCase().replace(/[^a-z]/g, '');
    return `${first}.${last}@${this.schoolEmailPrefix}.soma.com`;
  }

  get studentEmailPreview(): string {
    const f = this.studentForm.get('firstName')?.value ?? '';
    const l = this.studentForm.get('lastName')?.value ?? '';
    return f && l ? this.generateEmail(f, l) : '';
  }

  get teacherEmailPreview(): string {
    const f = this.teacherForm.get('firstName')?.value ?? '';
    const l = this.teacherForm.get('lastName')?.value ?? '';
    return f && l ? this.generateEmail(f, l) : '';
  }

  get parentEmailPreview(): string {
    const f = this.parentForm.get('firstName')?.value ?? '';
    const l = this.parentForm.get('lastName')?.value ?? '';
    return f && l ? this.generateEmail(f, l) : '';
  }

  isSubjectSelected(subject: string): boolean {
    return this.teacherForm.get('subjects')?.get(subject)?.value ?? false;
  }

  toggleSubject(subject: string): void {
    const control = this.teacherForm.get('subjects')?.get(subject);
    if (control) control.setValue(!control.value);
  }

  isFieldInvalid(form: FormGroup, field: string): boolean {
    const control = form.get(field);
    return !!(control?.invalid && control?.touched);
  }

  get filteredUsers(): OnboardedUser[] {
    const q = this.searchQuery().toLowerCase();
    return this.onboardedUsers().filter(u =>
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.includes(q)
    );
  }

  getInitials(name: string | undefined): string {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase();
}

  async onSubmitStudent(): Promise<void> {
    if (this.studentForm.invalid) { this.studentForm.markAllAsTouched(); return; }
    this.isSubmitting.set(true);
    await new Promise(r => setTimeout(r, 1500));

    const f = this.studentForm.value;
    const newUser: OnboardedUser = {
      id: Date.now(),
      name: `${f.firstName} ${f.lastName}`,
      email: this.generateEmail(f.firstName!, f.lastName!),
      role: 'student',
      grade: f.grade!,
      status: 'pending',
    };
    this.onboardedUsers.update(u => [newUser, ...u]);
    this.studentForm.reset();
    this.isSubmitting.set(false);
    this.successMessage.set(`Student ${newUser.name} added. Invite sent to ${newUser.email}`);
    setTimeout(() => this.successMessage.set(''), 4000);
  }

  async onSubmitTeacher(): Promise<void> {
    if (this.teacherForm.invalid) { this.teacherForm.markAllAsTouched(); return; }
    this.isSubmitting.set(true);
    await new Promise(r => setTimeout(r, 1500));

    const f = this.teacherForm.value;
    const selectedSubs = this.subjects.filter(s => this.isSubjectSelected(s));
    const newUser: OnboardedUser = {
      id: Date.now(),
      name: `${f.firstName} ${f.lastName}`,
      email: this.generateEmail(f.firstName!, f.lastName!),
      role: 'teacher',
      subjects: selectedSubs,
      status: 'pending',
    };
    this.onboardedUsers.update(u => [newUser, ...u]);
    this.teacherForm.reset();
    this.isSubmitting.set(false);
    this.successMessage.set(`Teacher ${newUser.name} added. Invite sent to ${newUser.email}`);
    setTimeout(() => this.successMessage.set(''), 4000);
  }

  async onSubmitParent(): Promise<void> {
    if (this.parentForm.invalid) { this.parentForm.markAllAsTouched(); return; }
    this.isSubmitting.set(true);
    await new Promise(r => setTimeout(r, 1500));

    const f = this.parentForm.value;
    const newUser: OnboardedUser = {
      id: Date.now(),
      name: `${f.firstName} ${f.lastName}`,
      email: this.generateEmail(f.firstName!, f.lastName!),
      role: 'parent',
      status: 'pending',
    };
    this.onboardedUsers.update(u => [newUser, ...u]);
    this.parentForm.reset();
    this.isSubmitting.set(false);
    this.successMessage.set(`Parent ${newUser.name} added. Invite sent to ${newUser.email}`);
    setTimeout(() => this.successMessage.set(''), 4000);
  }

  removeUser(id: number): void {
    this.onboardedUsers.update(u => u.filter(user => user.id !== id));
  }

  getRoleBadgeClass(role: UserRole): string {
    return role === 'student' ? 'badge-primary' : role === 'teacher' ? 'badge-accent' : 'badge-neutral';
  }
}
