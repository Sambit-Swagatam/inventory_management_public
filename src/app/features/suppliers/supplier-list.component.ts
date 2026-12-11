import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../core/services/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { applyBackendValidationErrors } from '../../core/utils/form-validation.util';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-supplier-list',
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
    InrCurrencyPipe,
  ],
  templateUrl: './supplier-list.component.html',
  styleUrl: './supplier-list.component.css',
})
export class SupplierListComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);
  protected authService = inject(AuthService);

  columns = ['code', 'name', 'gstin', 'balance', 'actions'];

  suppliers = signal<any[]>([]);
  states = signal<any[]>([]);
  showForm = signal(false);
  editingId = signal<number | null>(null);

  selectedSupplier = signal<any | null>(null);
  ledgerData = signal<any[]>([]);

  supplierForm = this.fb.group({
    supplierName: ['', [Validators.required]],
    contactPerson: [''],
    mobile: ['', [Validators.required]],
    email: [''],
    gstin: ['', [Validators.pattern(/^[0-9A-Z]{15}$/)]],
    pan: [''],
    address: ['', [Validators.required]],
    city: ['Bhubaneswar', [Validators.required]],
    stateCode: ['21', [Validators.required]],
    stateName: ['Odisha', [Validators.required]],
    pincode: ['', [Validators.required]],
    openingBalance: [0],
  });

  ngOnInit(): void {
    this.loadSuppliers();
    this.loadStates();
  }

  loadSuppliers(): void {
    this.http.get<{ data: any[] }>(`${environment.apiUrl}/suppliers?limit=100`).subscribe({
      next: (res) => this.suppliers.set(res.data || res),
    });
  }

  loadStates(): void {
    this.http.get<{ data: any[] }>(`${environment.apiUrl}/company/states`).subscribe({
      next: (res) => this.states.set(res.data || res),
    });
  }

  onStateChange(code: string): void {
    const s = this.states().find((st) => st.stateCode === code);
    if (s) this.supplierForm.patchValue({ stateName: s.stateName });
  }

  openCreateForm(): void {
    this.editingId.set(null);
    this.supplierForm.reset({
      supplierName: '',
      contactPerson: '',
      mobile: '',
      email: '',
      gstin: '',
      pan: '',
      address: '',
      city: 'Bhubaneswar',
      stateCode: '21',
      stateName: 'Odisha',
      pincode: '',
      openingBalance: 0,
    });
    this.showForm.set(true);
  }

  openEditForm(supp: any): void {
    this.editingId.set(supp.id);
    this.supplierForm.patchValue({
      supplierName: supp.supplierName,
      contactPerson: supp.contactPerson || '',
      mobile: supp.mobile,
      email: supp.email || '',
      gstin: supp.gstin || '',
      pan: supp.pan || '',
      address: supp.address,
      city: supp.city || '',
      stateCode: supp.stateCode,
      stateName: supp.stateName,
      pincode: supp.pincode || '',
      openingBalance: 0,
    });
    this.showForm.set(true);
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    const raw = this.supplierForm.value;
    const payload: Record<string, any> = {
      supplierName: raw.supplierName?.trim(),
      mobile: raw.mobile?.trim(),
      address: raw.address?.trim(),
      city: raw.city?.trim(),
      stateCode: raw.stateCode,
      stateName: raw.stateName,
      pincode: raw.pincode?.trim(),
    };
    if (raw.contactPerson?.trim()) payload['contactPerson'] = raw.contactPerson.trim();
    if (raw.email?.trim()) payload['email'] = raw.email.trim();
    if (raw.gstin?.trim()) payload['gstin'] = raw.gstin.trim().toUpperCase();
    if (raw.pan?.trim()) payload['pan'] = raw.pan.trim().toUpperCase();

    const id = this.editingId();

    if (id) {
      this.http.patch<{ data: any }>(`${environment.apiUrl}/suppliers/${id}`, payload).subscribe({
        next: () => {
          this.notify.success('Supplier profile updated successfully!');
          this.showForm.set(false);
          this.loadSuppliers();
        },
        error: (err) => applyBackendValidationErrors(this.supplierForm, err),
      });
    } else {
      payload['openingBalance'] = Number(raw.openingBalance || 0);
      this.http.post<{ data: any }>(`${environment.apiUrl}/suppliers`, payload).subscribe({
        next: () => {
          this.notify.success('Supplier registered successfully!');
          this.showForm.set(false);
          this.loadSuppliers();
        },
        error: (err) => applyBackendValidationErrors(this.supplierForm, err),
      });
    }
  }

  viewLedger(supp: any): void {
    this.selectedSupplier.set(supp);
    this.http.get<{ data: any }>(`${environment.apiUrl}/suppliers/${supp.id}/ledger`).subscribe({
      next: (res) => {
        const d = res.data || res;
        this.ledgerData.set(d.ledger || []);
      },
    });
  }
}
