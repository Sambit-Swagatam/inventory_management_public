import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-invoice-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './invoice-detail.component.html',
  styleUrl: './invoice-detail.component.css',
})
export class InvoiceDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private http = inject(HttpClient);

  invoice = signal<any | null>(null);
  company = signal<any | null>(null);
  isLoading = signal(true);
  printMode = signal<'a4' | 'thermal'>('a4');

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      // 1. Fetch Invoice
      this.http.get<{ data: any }>(`${environment.apiUrl}/sales-invoices/${id}`).subscribe({
        next: (res) => {
          this.invoice.set(res.data);
          this.isLoading.set(false);
        },
        error: () => this.isLoading.set(false),
      });

      // 2. Fetch Company Profile (for legal details, bank details & thermal header)
      this.http.get<{ data: any }>(`${environment.apiUrl}/company/profile`).subscribe({
        next: (res) => this.company.set(res.data || res),
        error: () => {},
      });
    }
  }

  setFormat(mode: 'a4' | 'thermal'): void {
    this.printMode.set(mode);
  }

  printA4(): void {
    this.printMode.set('a4');
    setTimeout(() => {
      window.print();
    }, 150);
  }

  printThermal(): void {
    this.printMode.set('thermal');
    setTimeout(() => {
      window.print();
    }, 150);
  }

  getTotalQty(): number {
    const items = this.invoice()?.items || [];
    return items.reduce((sum: number, it: any) => sum + Number(it.quantity || 0), 0);
  }
}
