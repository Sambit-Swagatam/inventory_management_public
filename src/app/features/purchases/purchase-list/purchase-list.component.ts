import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialogModule } from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { environment } from '../../../../environments/environment';

export interface PurchaseInvoiceRecord {
  id: number;
  billNumber: string;
  supplierInvoiceNumber: string;
  supplierNameSnapshot: string;
  supplierGstinSnapshot?: string;
  purchaseDate: string;
  dueDate: string;
  supplyType: string;
  totalTaxableAmount: string;
  totalTaxAmount: string;
  grandTotal: string;
  paidAmount: string;
  outstandingAmount: string;
  status: string;
  paymentStatus: string;
  items?: any[];
}

@Component({
  selector: 'app-purchase-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatDividerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './purchase-list.component.html',
  styleUrl: './purchase-list.component.css',
})
export class PurchaseListComponent implements OnInit {
  private http = inject(HttpClient);

  purchases = signal<PurchaseInvoiceRecord[]>([]);
  totalCount = signal(0);
  page = signal(1);
  pageSize = signal(15);
  totalPages = signal(1);
  isLoading = signal(false);

  searchControl = new FormControl('');

  displayedColumns = [
    'billNumber',
    'supplier',
    'date',
    'supplyType',
    'taxable',
    'tax',
    'grandTotal',
    'outstanding',
    'status',
    'actions',
  ];

  selectedBill = signal<PurchaseInvoiceRecord | null>(null);
  billLoading = signal(false);
  billItems = signal<any[]>([]);

  ngOnInit(): void {
    this.loadPurchases();

    this.searchControl.valueChanges
      .pipe(debounceTime(350), distinctUntilChanged())
      .subscribe(() => {
        this.page.set(1);
        this.loadPurchases();
      });
  }

  loadPurchases(): void {
    this.isLoading.set(true);
    const search = this.searchControl.value || '';
    const url = `${environment.apiUrl}/purchases?page=${this.page()}&limit=${this.pageSize()}&search=${encodeURIComponent(search)}`;

    this.http.get<any>(url).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const data = res?.data?.data || res?.data || [];
        const meta = res?.data?.meta || { total: data.length, totalPages: 1 };
        this.purchases.set(data);
        this.totalCount.set(meta.total || data.length);
        this.totalPages.set(meta.totalPages || 1);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  setPage(p: number): void {
    this.page.set(p);
    this.loadPurchases();
  }

  viewBillDetails(row: PurchaseInvoiceRecord): void {
    this.selectedBill.set(row);
    this.billLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/purchases/${row.id}`).subscribe({
      next: (res) => {
        this.billLoading.set(false);
        const bill = res?.data || res;
        this.selectedBill.set(bill);
        this.billItems.set(bill?.items || []);
      },
      error: () => {
        this.billLoading.set(false);
      },
    });
  }
}
