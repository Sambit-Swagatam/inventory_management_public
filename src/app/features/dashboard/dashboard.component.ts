import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { environment } from '../../../environments/environment';

export interface DashboardMetrics {
  isSalesOperator?: boolean;
  totalInvoicesCreated?: number;
  todayGst?: string;
  monthlyGst?: string;
  totalProducts: number;
  totalCategories: number;
  totalStockQuantity: string;
  totalInventoryValuation: string;
  todaySales: string;
  monthlySales: string;
  totalPurchaseAmount: string;
  totalOutstandingPayments: string;
  totalCustomers: number;
  totalSuppliers: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  recentInvoices: any[];
  recentStockMovements: any[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit {
  private http = inject(HttpClient);

  metrics = signal<DashboardMetrics | null>(null);
  isLoading = signal(true);

  ngOnInit(): void {
    this.loadMetrics();
  }

  loadMetrics(): void {
    this.isLoading.set(true);
    this.http.get<{ data: DashboardMetrics }>(`${environment.apiUrl}/dashboard/metrics`).subscribe({
      next: (res) => {
        this.metrics.set(res.data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }
}
