import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormControl } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../core/services/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { applyBackendValidationErrors } from '../../core/utils/form-validation.util';
import { environment } from '../../../environments/environment';

export interface CustomerRecord {
  id: number;
  customerName: string;
  customerType: string;
  mobile: string;
  email?: string;
  gstin?: string;
  stateCode: string;
  stateName: string;
  city: string;
  pincode: string;
  billingAddress: string;
  currentBalance: string;
  isActive: boolean;
}

@Component({
  selector: 'app-customer-list',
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
    InrCurrencyPipe,
  ],
  templateUrl: './customer-list.component.html',
  styleUrl: './customer-list.component.css',
})
export class CustomerListComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);
  protected authService = inject(AuthService);

  columns = ['name', 'contact', 'gstin', 'location', 'balance', 'actions'];
  customers = signal<CustomerRecord[]>([]);
  filteredCustomers = signal<CustomerRecord[]>([]);
  totalCustomers = signal(0);
  states = signal<any[]>([]);
  isLoading = signal(true);
  isSubmitting = signal(false);

  showFormModal = signal(false);
  editingCustomerId = signal<number | null>(null);

  selectedCustomerForLedger = signal<CustomerRecord | null>(null);
  loadingLedger = signal(false);
  customerLedgerEntries = signal<any[]>([]);

  searchControl = new FormControl('');

  customerForm: FormGroup = this.fb.group({
    customerName: ['', [Validators.required]],
    customerType: ['INDIVIDUAL', [Validators.required]],
    mobile: ['', [Validators.required]],
    email: [''],
    gstin: ['', [Validators.pattern(/^[0-9A-Z]{15}$/)]],
    billingAddress: [''],
    city: ['Bhubaneswar', [Validators.required]],
    stateCode: ['21', [Validators.required, Validators.minLength(2), Validators.maxLength(2)]],
    stateName: ['Odisha', [Validators.required]],
    pincode: ['751001', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadCustomers();
    this.loadStates();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((query) => {
        this.filterList(query || '');
      });
  }

  loadCustomers(): void {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/customers?limit=1000`).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const list = res?.data?.data || res?.data || [];
        this.customers.set(list);
        this.totalCustomers.set(list.length);
        this.filterList(this.searchControl.value || '');
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadStates(): void {
    this.http.get<any>(`${environment.apiUrl}/company/states`).subscribe({
      next: (res) => this.states.set(res?.data || res || []),
    });
  }

  filterList(query: string): void {
    const q = query.toLowerCase().trim();
    if (!q) {
      this.filteredCustomers.set(this.customers());
      return;
    }
    const filtered = this.customers().filter(
      (c) =>
        c.customerName?.toLowerCase().includes(q) ||
        c.mobile?.includes(q) ||
        c.gstin?.toLowerCase().includes(q) ||
        c.city?.toLowerCase().includes(q),
    );
    this.filteredCustomers.set(filtered);
  }

  onStateChange(code: string): void {
    const s = this.states().find((st) => st.stateCode === code);
    if (s) this.customerForm.patchValue({ stateName: s.stateName });
  }

  openCreateModal(): void {
    this.editingCustomerId.set(null);
    this.customerForm.reset({
      customerName: '',
      customerType: 'INDIVIDUAL',
      mobile: '',
      email: '',
      gstin: '',
      billingAddress: '',
      city: 'Bhubaneswar',
      stateCode: '21',
      stateName: 'Odisha',
      pincode: '751001',
    });
    this.showFormModal.set(true);
  }

  openEditModal(c: CustomerRecord): void {
    this.editingCustomerId.set(c.id);
    this.customerForm.patchValue({
      customerName: c.customerName,
      customerType: c.customerType,
      mobile: c.mobile,
      email: c.email || '',
      gstin: c.gstin || '',
      billingAddress: c.billingAddress,
      city: c.city,
      stateCode: c.stateCode,
      stateName: c.stateName,
      pincode: c.pincode,
    });
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
  }

  viewLedger(c: CustomerRecord): void {
    this.selectedCustomerForLedger.set(c);
    this.loadingLedger.set(true);
    this.http.get<any>(`${environment.apiUrl}/payments/statement/customer/${c.id}`).subscribe({
      next: (res) => {
        this.loadingLedger.set(false);
        const data = res?.data || res;
        this.customerLedgerEntries.set(data?.ledger || []);
      },
      error: () => this.loadingLedger.set(false),
    });
  }

  onSubmit(): void {
    if (this.customerForm.invalid) {
      this.customerForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    const raw = this.customerForm.value;
    const payload: Record<string, any> = {
      customerName: raw.customerName?.trim(),
      customerType: raw.customerType,
      mobile: raw.mobile?.trim(),
      city: raw.city?.trim(),
      stateCode: raw.stateCode,
      stateName: raw.stateName,
      pincode: raw.pincode?.trim(),
    };
    if (raw.billingAddress?.trim()) payload['billingAddress'] = raw.billingAddress.trim();
    if (raw.email?.trim()) payload['email'] = raw.email.trim();
    if (raw.gstin?.trim()) payload['gstin'] = raw.gstin.trim().toUpperCase();

    const editId = this.editingCustomerId();

    if (editId) {
      this.http.patch<any>(`${environment.apiUrl}/customers/${editId}`, payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.notify.success('Customer updated successfully!');
          this.closeFormModal();
          this.loadCustomers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          applyBackendValidationErrors(this.customerForm, err);
        },
      });
    } else {
      this.http.post<any>(`${environment.apiUrl}/customers`, payload).subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.notify.success('Customer registered successfully!');
          this.closeFormModal();
          this.loadCustomers();
        },
        error: (err) => {
          this.isSubmitting.set(false);
          applyBackendValidationErrors(this.customerForm, err);
        },
      });
    }
  }
}
