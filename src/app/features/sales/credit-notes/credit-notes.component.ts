import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../../core/services/notification.service';
import { environment } from '../../../../environments/environment';

export interface CreditNoteRecord {
  id: number;
  creditNoteNumber: string;
  creditNoteDate: string;
  taxableAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  totalAmount: string;
  reasonCode: string;
  isRefunded: boolean;
  salesInvoice?: { invoiceNumber: string; invoiceDate: string };
  customer?: { customerName: string; gstin: string };
}

@Component({
  selector: 'app-credit-notes',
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
  templateUrl: './credit-notes.component.html',
  styleUrl: './credit-notes.component.css',
})
export class CreditNotesComponent implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private notify = inject(NotificationService);

  creditNotes = signal<CreditNoteRecord[]>([]);
  finalizedInvoices = signal<any[]>([]);
  isLoading = signal(false);

  showReturnModal = signal(false);
  loadingInvoice = signal(false);
  selectedInvoice = signal<any | null>(null);
  isSubmittingReturn = signal(false);

  displayedColumns = [
    'noteNumber',
    'customer',
    'invoice',
    'reason',
    'taxable',
    'tax',
    'total',
  ];

  returnForm: FormGroup = this.fb.group({
    salesInvoiceId: [null, [Validators.required]],
    reason: ['', [Validators.required, Validators.maxLength(255)]],
    items: this.fb.array([]),
  });

  get itemsArray(): FormArray {
    return this.returnForm.get('items') as FormArray;
  }

  ngOnInit(): void {
    this.loadCreditNotes();
  }

  loadCreditNotes(): void {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/returns-and-notes/credit-notes`).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        this.creditNotes.set(res?.data || []);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  openReturnModal(): void {
    this.showReturnModal.set(true);
    this.selectedInvoice.set(null);
    this.returnForm.reset({ salesInvoiceId: null, reason: '' });
    this.itemsArray.clear();

    // Fetch finalized invoices
    this.http.get<any>(`${environment.apiUrl}/sales-invoices?status=FINALIZED&limit=100`).subscribe({
      next: (res) => {
        this.finalizedInvoices.set(res?.data?.data || res?.data || []);
      },
    });
  }

  closeReturnModal(): void {
    this.showReturnModal.set(false);
  }

  onInvoiceSelect(invoiceId: number): void {
    this.loadingInvoice.set(true);
    this.itemsArray.clear();

    this.http.get<any>(`${environment.apiUrl}/sales-invoices/${invoiceId}`).subscribe({
      next: (res) => {
        this.loadingInvoice.set(false);
        const inv = res?.data || res;
        this.selectedInvoice.set(inv);

        if (inv?.items && inv.items.length > 0) {
          inv.items.forEach((it: any) => {
            this.itemsArray.push(
              this.fb.group({
                productId: [it.productId, [Validators.required]],
                quantity: [0, [Validators.required, Validators.min(0)]],
              }),
            );
          });
        }
      },
      error: () => {
        this.loadingInvoice.set(false);
      },
    });
  }

  submitSalesReturn(): void {
    if (this.returnForm.invalid) {
      this.returnForm.markAllAsTouched();
      return;
    }

    const val = this.returnForm.value;
    const returnItems = val.items
      .filter((it: any) => Number(it.quantity) > 0)
      .map((it: any) => ({
        productId: Number(it.productId),
        quantity: Number(it.quantity),
      }));

    if (returnItems.length === 0) {
      this.notify.error('Please specify a return quantity greater than 0 for at least one item.');
      return;
    }

    this.isSubmittingReturn.set(true);
    const payload = {
      salesInvoiceId: Number(val.salesInvoiceId),
      reason: val.reason.trim(),
      items: returnItems,
    };

    this.http.post<any>(`${environment.apiUrl}/returns-and-notes/sales-return`, payload).subscribe({
      next: (res) => {
        this.isSubmittingReturn.set(false);
        this.notify.success('Sales return approved! Statutory Credit Note issued & physical stock restored.');
        this.closeReturnModal();
        this.loadCreditNotes();
      },
      error: (err) => {
        this.isSubmittingReturn.set(false);
        this.notify.error(err.error?.message || 'Failed to process sales return.');
      },
    });
  }
}
