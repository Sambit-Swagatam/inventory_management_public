import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { InrCurrencyPipe } from '../../shared/pipes/inr-currency.pipe';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-gst-report',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatTabsModule,
    InrCurrencyPipe,
  ],
  templateUrl: './gst-report.component.html',
  styleUrl: './gst-report.component.css',
})
export class GstReportComponent implements OnInit {
  private http = inject(HttpClient);

  gstColumns = ['gstRate', 'supplyType', 'taxable', 'cgst', 'sgst', 'igst', 'totalTax'];
  hsnColumns = ['hsn', 'uom', 'qty', 'taxable', 'cgst', 'sgst', 'igst', 'total'];

  gstSummary = signal<any[]>([]);
  hsnSummary = signal<any[]>([]);

  ngOnInit(): void {
    this.loadReports();
  }

  loadReports(): void {
    this.http.get<{ data: any[] }>(`${environment.apiUrl}/reports/gst-summary`).subscribe({
      next: (res) => this.gstSummary.set(res.data || res),
    });

    this.http.get<{ data: any[] }>(`${environment.apiUrl}/reports/hsn-summary`).subscribe({
      next: (res) => this.hsnSummary.set(res.data || res),
    });
  }
}
