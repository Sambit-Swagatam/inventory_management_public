import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NotificationService } from '../../../core/services/notification.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-stock-movements',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatSelectModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './stock-movements.component.html',
  styleUrl: './stock-movements.component.css',
})
export class StockMovementsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private notify = inject(NotificationService);

  columns = ['date', 'type', 'prev', 'qty', 'new', 'ref', 'remarks'];
  products = signal<any[]>([]);
  warehouses = signal<any[]>([]);
  selectedProductId = signal<number>(1);
  movements = signal<any[]>([]);
  isLoading = signal(true);

  showAdjustmentModal = signal(false);
  isSubmittingAdj = signal(false);
  selectedAdjProduct = signal<any | null>(null);
  discrepancy = signal<number>(0);

  adjForm: FormGroup = this.fb.group({
    warehouseId: [1, [Validators.required]],
    adjustmentDate: [new Date().toISOString().split('T')[0], [Validators.required]],
    adjustmentReason: ['PHYSICAL_COUNT_DISCREPANCY', [Validators.required]],
    productId: [null, [Validators.required]],
    physicalQuantity: [0, [Validators.required, Validators.min(0)]],
    remarks: [''],
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadWarehouses();
  }

  loadProducts(): void {
    this.http.get<any>(`${environment.apiUrl}/products?limit=1000`).subscribe({
      next: (res) => {
        const list = res?.data?.data || res?.data || [];
        this.products.set(list);
        if (list.length > 0) {
          const currentId = this.selectedProductId();
          const targetId = list.some((p: any) => p.id === currentId) ? currentId : list[0].id;
          this.selectedProductId.set(targetId);
          this.loadLedger(targetId);
        } else {
          this.isLoading.set(false);
        }
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadWarehouses(): void {
    this.http.get<any>(`${environment.apiUrl}/company/warehouses`).subscribe({
      next: (res) => {
        const list = res?.data || [];
        this.warehouses.set(list);
        if (list.length > 0) {
          this.adjForm.patchValue({ warehouseId: list[0].id });
        }
      },
    });
  }

  onProductSelected(pId: number): void {
    this.selectedProductId.set(pId);
    this.loadLedger(pId);
  }

  loadLedger(productId: number): void {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/inventory/ledger/${productId}`).subscribe({
      next: (res) => {
        this.movements.set(res?.data || res || []);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  openAdjustmentModal(): void {
    this.showAdjustmentModal.set(true);
    const currId = this.selectedProductId();
    const prod = this.products().find((p) => p.id === currId) || this.products()[0];
    if (prod) {
      this.selectedAdjProduct.set(prod);
      this.adjForm.patchValue({
        productId: prod.id,
        physicalQuantity: Number(prod.currentStock) || 0,
        remarks: '',
      });
      this.calcDiscrepancy();
    }
  }

  closeAdjustmentModal(): void {
    this.showAdjustmentModal.set(false);
  }

  onAdjProductSelect(productId: number): void {
    const prod = this.products().find((p) => p.id === productId);
    this.selectedAdjProduct.set(prod || null);
    if (prod) {
      this.adjForm.patchValue({ physicalQuantity: Number(prod.currentStock) || 0 });
      this.calcDiscrepancy();
    }
  }

  calcDiscrepancy(): void {
    const sys = Number(this.selectedAdjProduct()?.currentStock) || 0;
    const phys = Number(this.adjForm.get('physicalQuantity')?.value) || 0;
    this.discrepancy.set(Math.round((phys - sys) * 1000) / 1000);
  }

  submitAdjustment(): void {
    if (this.adjForm.invalid) {
      this.adjForm.markAllAsTouched();
      return;
    }

    this.isSubmittingAdj.set(true);
    const val = this.adjForm.value;
    const payload = {
      warehouseId: Number(val.warehouseId),
      adjustmentDate: val.adjustmentDate,
      adjustmentReason: val.adjustmentReason,
      remarks: val.remarks || undefined,
      items: [
        {
          productId: Number(val.productId),
          physicalQuantity: Number(val.physicalQuantity),
          remarks: val.remarks || undefined,
        },
      ],
    };

    this.http.post<any>(`${environment.apiUrl}/inventory/adjustments`, payload).subscribe({
      next: (res) => {
        this.isSubmittingAdj.set(false);
        const adj = res?.data || res;
        this.notify.success(`Stock adjustment #${adj.adjustmentNumber || ''} saved! Inventory updated.`);
        this.closeAdjustmentModal();
        this.loadProducts();
      },
      error: (err) => {
        this.isSubmittingAdj.set(false);
        this.notify.error(err.error?.message || 'Failed to record stock adjustment.');
      },
    });
  }
}
