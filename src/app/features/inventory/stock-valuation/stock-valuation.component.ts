import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { environment } from '../../../../environments/environment';

export interface ValuationItem {
  productId: number;
  sku: string;
  name: string;
  currentStock: string;
  latestPurchaseRate: string;
  valuation: string;
}

@Component({
  selector: 'app-stock-valuation',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatTableModule,
    MatIconModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './stock-valuation.component.html',
  styleUrl: './stock-valuation.component.css',
})
export class StockValuationComponent implements OnInit {
  private http = inject(HttpClient);

  totalValuation = signal('0.00');
  totalStockQty = signal('0.000');
  lowStockCount = signal(0);
  items = signal<ValuationItem[]>([]);
  isLoading = signal(false);

  displayedColumns = ['sku', 'name', 'stock', 'rate', 'valuation'];

  ngOnInit(): void {
    this.loadValuation();
  }

  loadValuation(): void {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/inventory/valuation`).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const data = res?.data || res;
        this.totalValuation.set(data?.totalValuation || '0.00');
        this.totalStockQty.set(data?.totalStockQty || '0.000');
        this.items.set(data?.items || []);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });

    this.http.get<any>(`${environment.apiUrl}/inventory/alerts`).subscribe({
      next: (res) => {
        const data = res?.data || res;
        this.lowStockCount.set((data?.lowStockCount || 0) + (data?.outOfStockCount || 0));
      },
    });
  }
}
