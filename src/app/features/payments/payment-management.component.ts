import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTabsModule } from '@angular/material/tabs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../core/services/notification.service';
import { environment } from '../../../environments/environment';

export interface PartyOption {
  id: number;
  name: string;
  gstin?: string;
  balance: string;
}

@Component({
  selector: 'app-payment-management',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatTableModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './payment-management.component.html',
  styleUrl: './payment-management.component.css',
})
export class PaymentManagementComponent implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private notify = inject(NotificationService);

  customers = signal<PartyOption[]>([]);
  suppliers = signal<PartyOption[]>([]);

  selectedCustomer = signal<any | null>(null);
  selectedSupplier = signal<any | null>(null);

  customerLedger = signal<any[]>([]);
  supplierLedger = signal<any[]>([]);

  loadingCustomerLedger = signal(false);
  loadingSupplierLedger = signal(false);

  isSubmittingReceipt = signal(false);
  isSubmittingPayment = signal(false);

  customerReceiptForm: FormGroup = this.fb.group({
    customerId: [null, [Validators.required]],
    paymentDate: [new Date().toISOString().split('T')[0], [Validators.required]],
    paymentMode: ['BANK_TRANSFER', [Validators.required]],
    amount: [null, [Validators.required, Validators.min(0.01)]],
    transactionReference: [''],
    bankName: [''],
    notes: [''],
  });

  supplierPaymentForm: FormGroup = this.fb.group({
    supplierId: [null, [Validators.required]],
    paymentDate: [new Date().toISOString().split('T')[0], [Validators.required]],
    paymentMode: ['BANK_TRANSFER', [Validators.required]],
    amount: [null, [Validators.required, Validators.min(0.01)]],
    transactionReference: [''],
    bankName: [''],
    notes: [''],
  });

  ngOnInit(): void {
    this.loadParties();
  }

  loadParties(): void {
    // 1. Customers
    this.http.get<any>(`${environment.apiUrl}/customers?limit=1000`).subscribe({
      next: (res) => {
        const list = res?.data?.data || res?.data || [];
        this.customers.set(
          list.map((c: any) => ({
            id: c.id,
            name: c.customerName,
            gstin: c.gstin,
            balance: c.currentBalance,
          })),
        );
      },
    });

    // 2. Suppliers
    this.http.get<any>(`${environment.apiUrl}/suppliers?limit=1000`).subscribe({
      next: (res) => {
        const list = res?.data?.data || res?.data || [];
        this.suppliers.set(
          list.map((s: any) => ({
            id: s.id,
            name: s.supplierName,
            gstin: s.gstin,
            balance: s.currentBalance,
          })),
        );
      },
    });
  }

  onCustomerSelect(customerId: number): void {
    this.loadingCustomerLedger.set(true);
    this.http.get<any>(`${environment.apiUrl}/payments/statement/customer/${customerId}`).subscribe({
      next: (res) => {
        this.loadingCustomerLedger.set(false);
        const data = res?.data || res;
        this.selectedCustomer.set(data.customer || null);
        this.customerLedger.set(data.ledger || []);
      },
      error: () => {
        this.loadingCustomerLedger.set(false);
      },
    });
  }

  onSupplierSelect(supplierId: number): void {
    this.loadingSupplierLedger.set(true);
    this.http.get<any>(`${environment.apiUrl}/payments/statement/supplier/${supplierId}`).subscribe({
      next: (res) => {
        this.loadingSupplierLedger.set(false);
        const data = res?.data || res;
        this.selectedSupplier.set(data.supplier || null);
        this.supplierLedger.set(data.ledger || []);
      },
      error: () => {
        this.loadingSupplierLedger.set(false);
      },
    });
  }

  submitCustomerReceipt(): void {
    if (this.customerReceiptForm.invalid) {
      this.customerReceiptForm.markAllAsTouched();
      return;
    }

    this.isSubmittingReceipt.set(true);
    const val = this.customerReceiptForm.value;
    const payload = {
      customerId: Number(val.customerId),
      paymentDate: val.paymentDate,
      paymentMode: val.paymentMode,
      amount: Number(val.amount),
      transactionReference: val.transactionReference || undefined,
      bankName: val.bankName || undefined,
      notes: val.notes || undefined,
    };

    this.http.post<any>(`${environment.apiUrl}/payments/customer-receipt`, payload).subscribe({
      next: (res) => {
        this.isSubmittingReceipt.set(false);
        const receipt = res?.data || res;
        this.notify.success(`Receipt #${receipt.receiptNumber || ''} recorded successfully! Customer balance reduced.`);
        this.customerReceiptForm.patchValue({ amount: null, transactionReference: '', notes: '' });
        // Refresh customer list & ledger
        this.loadParties();
        this.onCustomerSelect(payload.customerId);
      },
      error: (err) => {
        this.isSubmittingReceipt.set(false);
        this.notify.error(err.error?.message || 'Failed to record customer receipt.');
      },
    });
  }

  submitSupplierPayment(): void {
    if (this.supplierPaymentForm.invalid) {
      this.supplierPaymentForm.markAllAsTouched();
      return;
    }

    this.isSubmittingPayment.set(true);
    const val = this.supplierPaymentForm.value;
    const payload = {
      supplierId: Number(val.supplierId),
      paymentDate: val.paymentDate,
      paymentMode: val.paymentMode,
      amount: Number(val.amount),
      transactionReference: val.transactionReference || undefined,
      bankName: val.bankName || undefined,
      notes: val.notes || undefined,
    };

    this.http.post<any>(`${environment.apiUrl}/payments/supplier-payment`, payload).subscribe({
      next: (res) => {
        this.isSubmittingPayment.set(false);
        const pmt = res?.data || res;
        this.notify.success(`Payment voucher #${pmt.voucherNumber || ''} recorded successfully! Supplier liability reduced.`);
        this.supplierPaymentForm.patchValue({ amount: null, transactionReference: '', notes: '' });
        // Refresh supplier list & ledger
        this.loadParties();
        this.onSupplierSelect(payload.supplierId);
      },
      error: (err) => {
        this.isSubmittingPayment.set(false);
        this.notify.error(err.error?.message || 'Failed to record supplier payment.');
      },
    });
  }
}
