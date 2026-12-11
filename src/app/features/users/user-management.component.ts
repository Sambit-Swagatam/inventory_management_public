import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NotificationService } from '../../core/services/notification.service';
import { environment } from '../../../environments/environment';

export interface UserRecord {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone?: string;
  isActive: boolean;
  roles?: { id: number; name: string }[];
  createdAt: string;
}

export interface RoleRecord {
  id: number;
  name: string;
  description?: string;
  permissions?: any[];
}

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDividerModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.css',
})
export class UserManagementComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  columns = ['user', 'contact', 'roles', 'status', 'actions'];
  users = signal<UserRecord[]>([]);
  roles = signal<RoleRecord[]>([]);
  isLoading = signal(true);
  isSubmitting = signal(false);

  showModal = signal(false);
  editingUser = signal<UserRecord | null>(null);

  userForm: FormGroup = this.fb.group({
    username: ['', [Validators.required]],
    fullName: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: [''],
    password: ['', [Validators.required, Validators.minLength(8)]],
    roleIds: [[], [Validators.required]],
  });

  ngOnInit(): void {
    this.loadUsers();
    this.loadRoles();
  }

  loadUsers(): void {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/users?limit=100`).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.users.set(res?.data?.data || res?.data || []);
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadRoles(): void {
    this.http.get<any>(`${environment.apiUrl}/rbac/roles`).subscribe({
      next: (res) => {
        this.roles.set(res?.data || res || []);
      },
    });
  }

  openCreateModal(): void {
    this.editingUser.set(null);
    this.userForm.reset({
      username: '',
      fullName: '',
      email: '',
      phone: '',
      password: '',
      roleIds: [],
    });
    this.userForm.get('username')?.setValidators([Validators.required]);
    this.userForm.get('password')?.setValidators([Validators.required, Validators.minLength(8)]);
    this.userForm.get('username')?.updateValueAndValidity();
    this.userForm.get('password')?.updateValueAndValidity();
    this.showModal.set(true);
  }

  openEditModal(user: UserRecord): void {
    this.editingUser.set(user);
    this.userForm.reset({
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || '',
      password: '',
      roleIds: user.roles?.map((r) => r.id) || [],
    });
    this.userForm.get('username')?.clearValidators();
    this.userForm.get('password')?.clearValidators();
    this.userForm.get('username')?.updateValueAndValidity();
    this.userForm.get('password')?.updateValueAndValidity();
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  toggleUserStatus(user: UserRecord): void {
    const newStatus = !user.isActive;
    this.http.patch<any>(`${environment.apiUrl}/users/${user.id}/status`, { isActive: newStatus }).subscribe({
      next: () => {
        this.notify.success(`User ${user.fullName} ${newStatus ? 'activated' : 'deactivated'} successfully.`);
        this.loadUsers();
      },
      error: (err) => {
        this.notify.error(err.error?.message || 'Failed to update user status.');
      },
    });
  }

  submitUser(): void {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const val = this.userForm.value;
    const editing = this.editingUser();

    if (editing) {
      const payload = {
        fullName: val.fullName,
        phone: val.phone || undefined,
        roleIds: val.roleIds,
      };
      this.http.put<any>(`${environment.apiUrl}/users/${editing.id}`, payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.notify.success('User updated successfully!');
          this.closeModal();
          this.loadUsers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.notify.error(err.error?.message || 'Failed to update user.');
        },
      });
    } else {
      const payload = {
        username: val.username.trim(),
        fullName: val.fullName.trim(),
        email: val.email.trim(),
        phone: val.phone || undefined,
        password: val.password,
        roleIds: val.roleIds,
      };
      this.http.post<any>(`${environment.apiUrl}/users`, payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.notify.success('User created successfully!');
          this.closeModal();
          this.loadUsers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          this.notify.error(err.error?.message || 'Failed to create user.');
        },
      });
    }
  }
}
