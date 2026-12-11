import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NotificationService } from '../../core/services/notification.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-company-settings',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './company-settings.component.html',
  styleUrl: './company-settings.component.css',
})
export class CompanySettingsComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);

  warehouses = signal<any[]>([]);
  financialYears = signal<any[]>([]);
  isSavingProfile = signal(false);

  profileForm: FormGroup = this.fb.group({
    legalName: ['', [Validators.required]],
    tradeName: ['', [Validators.required]],
    gstin: ['', [Validators.required]],
    pan: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required]],
    addressLine1: ['', [Validators.required]],
    stateCode: ['', [Validators.required]],
    stateName: ['', [Validators.required]],
    bankName: [''],
    bankBranch: [''],
    bankAccountNo: [''],
    bankIfsc: [''],
    upiId: [''],
  });

  ngOnInit(): void {
    this.loadProfile();
    this.loadWarehouses();
    this.loadFinancialYears();
  }

  loadProfile(): void {
    this.http.get<any>(`${environment.apiUrl}/company/profile`).subscribe({
      next: (res) => {
        const data = res?.data || res;
        if (data) {
          this.profileForm.patchValue(data);
        }
      },
    });
  }

  loadWarehouses(): void {
    this.http.get<any>(`${environment.apiUrl}/company/warehouses`).subscribe({
      next: (res) => {
        this.warehouses.set(res?.data || res || []);
      },
    });
  }

  loadFinancialYears(): void {
    this.http.get<any>(`${environment.apiUrl}/company/financial-years`).subscribe({
      next: (res) => {
        this.financialYears.set(res?.data || res || []);
      },
    });
  }

  onSaveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.isSavingProfile.set(true);
    this.http.put<any>(`${environment.apiUrl}/company/profile`, this.profileForm.value).subscribe({
      next: () => {
        this.isSavingProfile.set(false);
        this.notify.success('Company profile updated successfully!');
      },
      error: (err) => {
        this.isSavingProfile.set(false);
        this.notify.error(err.error?.message || 'Failed to update profile.');
      },
    });
  }
}
