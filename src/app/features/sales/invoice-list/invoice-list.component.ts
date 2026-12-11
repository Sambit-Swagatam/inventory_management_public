import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-invoice-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './invoice-list.component.html',
  styleUrl: './invoice-list.component.css',
})
export class InvoiceListComponent implements OnInit {
  private http = inject(HttpClient);
  private notify = inject(NotificationService);
  protected authService = inject(AuthService);

  columns = ['invoiceNumber', 'invoiceDate', 'customer', 'supplyType', 'grandTotal', 'outstanding', 'status', 'actions'];

  invoices = signal<any[]>([]);
  totalInvoices = signal(0);
  pageIndex = 0;
  pageSize = 20;
  searchQuery = '';
  isLoading = signal(true);

  ngOnInit(): void {
    this.loadInvoices();
  }

  loadInvoices(): void {
    this.isLoading.set(true);
    let url = `${environment.apiUrl}/sales-invoices?page=${this.pageIndex + 1}&limit=${this.pageSize}`;
    if (this.searchQuery) {
      url += `&search=${encodeURIComponent(this.searchQuery)}`;
    }

    this.http.get<{ data: any[]; meta: any }>(url).subscribe({
      next: (res) => {
        this.invoices.set(res.data);
        this.totalInvoices.set(res.meta?.total || res.data.length);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  onSearch(query: string): void {
    this.searchQuery = query;
    this.pageIndex = 0;
    this.loadInvoices();
  }

  onPageChanged(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadInvoices();
  }

  finalizeDraft(id: number): void {
    this.http.post<{ data: any }>(`${environment.apiUrl}/sales-invoices/${id}/finalize`, {}).subscribe({
      next: (res) => {
        this.notify.success(`Invoice #${res.data.invoiceNumber} finalized successfully!`);
        this.loadInvoices();
      },
    });
  }
}
