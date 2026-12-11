import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../../core/services/notification.service';
import { environment } from '../../../../environments/environment';

export interface SupplierOption {
  id: number;
  supplierName: string;
  gstin?: string;
  stateCode: string;
  stateName: string;
  address: string;
  currentBalance: string;
}

export interface ProductItem {
  id: number;
  sku: string;
  name: string;
  hsnCode: string;
  gstRate: string;
  currentStock: string;
  unit?: { code: string };
  prices?: { purchaseRate: string; sellingRate: string }[];
}

export interface WarehouseOption {
  id: number;
  name: string;
  code: string;
}

@Component({
  selector: 'app-purchase-create',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './purchase-create.component.html',
  styleUrl: './purchase-create.component.css',
})
export class PurchaseCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private router = inject(Router);
  private notify = inject(NotificationService);

  suppliers = signal<SupplierOption[]>([]);
  products = signal<ProductItem[]>([]);
  warehouses = signal<WarehouseOption[]>([]);
  states = signal<{ stateCode: string; stateName: string }[]>([]);
  companyStateCode = signal('21'); // Default Odisha

  isSubmitting = signal(false);

  purchaseForm: FormGroup = this.fb.group({
    supplierId: [null, [Validators.required]],
    supplierInvoiceNumber: ['', [Validators.required, Validators.maxLength(50)]],
    warehouseId: [1, [Validators.required]],
    placeOfSupplyStateCode: ['21', [Validators.required]],
    purchaseDate: [new Date().toISOString().split('T')[0], [Validators.required]],
    dueDate: [new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], [Validators.required]],
    additionalCharges: [0],
    notes: [''],
    items: this.fb.array([]),
  });

  get itemsArray(): FormArray {
    return this.purchaseForm.get('items') as FormArray;
  }

  isIntraState = computed(() => {
    return this.purchaseForm.get('placeOfSupplyStateCode')?.value === this.companyStateCode();
  });

  itemCalculations = signal<any[]>([]);

  summary = signal({
    gross: 0,
    discount: 0,
    taxable: 0,
    cgst: 0,
    sgst: 0,
    igst: 0,
    tax: 0,
    additionalCharges: 0,
    roundOff: 0,
    grandTotal: 0,
  });

  ngOnInit(): void {
    this.loadInitialData();
    this.addItem(); // Start with one line item
  }

  loadInitialData(): void {
    // 1. Company Profile
    this.http.get<any>(`${environment.apiUrl}/company/profile`).subscribe({
      next: (res) => {
        const comp = res?.data || res;
        if (comp?.stateCode) {
          this.companyStateCode.set(comp.stateCode);
          if (!this.purchaseForm.get('placeOfSupplyStateCode')?.value) {
            this.purchaseForm.patchValue({ placeOfSupplyStateCode: comp.stateCode });
          }
        }
      },
      error: () => {},
    });

    // 2. Suppliers
    this.http.get<any>(`${environment.apiUrl}/suppliers`).subscribe({
      next: (res) => {
        this.suppliers.set(res?.data?.data || res?.data || []);
      },
    });

    // 3. Products
    this.http.get<any>(`${environment.apiUrl}/products?limit=1000`).subscribe({
      next: (res) => {
        this.products.set(res?.data?.data || res?.data || []);
      },
    });

    // 4. Warehouses
    this.http.get<any>(`${environment.apiUrl}/company/warehouses`).subscribe({
      next: (res) => {
        const whs = res?.data || [];
        this.warehouses.set(whs);
        if (whs.length > 0 && !this.purchaseForm.get('warehouseId')?.value) {
          this.purchaseForm.patchValue({ warehouseId: whs[0].id });
        }
      },
    });

    // 5. States
    this.http.get<any>(`${environment.apiUrl}/company/states`).subscribe({
      next: (res) => {
        this.states.set(res?.data || []);
      },
    });
  }

  createItemForm(): FormGroup {
    return this.fb.group({
      productId: [null, [Validators.required]],
      quantity: [1, [Validators.required, Validators.min(0.001)]],
      purchaseRate: [0, [Validators.required, Validators.min(0.01)]],
      discountAmount: [0, [Validators.min(0)]],
    });
  }

  addItem(): void {
    this.itemsArray.push(this.createItemForm());
    this.recalcTotals();
  }

  removeItem(index: number): void {
    if (this.itemsArray.length > 1) {
      this.itemsArray.removeAt(index);
      this.recalcTotals();
    }
  }

  onSupplierChange(supplierId: number): void {
    const sup = this.suppliers().find((s) => s.id === supplierId);
    if (sup && sup.stateCode) {
      this.purchaseForm.patchValue({ placeOfSupplyStateCode: sup.stateCode });
      this.recalcTotals();
    }
  }

  onStateChange(): void {
    this.recalcTotals();
  }

  onProductSelect(index: number, productId: number): void {
    const product = this.products().find((p) => p.id === productId);
    if (product) {
      const activePrice = product.prices && product.prices.length > 0 ? product.prices[0] : null;
      const rate = activePrice?.purchaseRate ? parseFloat(activePrice.purchaseRate) : 0;
      this.itemsArray.at(index).patchValue({
        purchaseRate: rate,
      });
      this.recalcTotals();
    }
  }

  getItemCalc(index: number): any {
    return this.itemCalculations()[index] || { hsnCode: '', gstRate: 0, taxAmount: 0, totalAmount: 0 };
  }

  recalcTotals(): void {
    const isIntra = this.isIntraState();
    let gross = 0;
    let discount = 0;
    let taxable = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    const calcs: any[] = [];

    for (let i = 0; i < this.itemsArray.length; i++) {
      const val = this.itemsArray.at(i).value;
      const product = this.products().find((p) => p.id === val.productId);
      const qty = parseFloat(val.quantity) || 0;
      const rate = parseFloat(val.purchaseRate) || 0;
      const disc = parseFloat(val.discountAmount) || 0;
      const gstRate = product ? parseFloat(product.gstRate) || 0 : 0;

      const lineGross = qty * rate;
      const lineTaxable = Math.max(0, lineGross - disc);

      let lineTax = 0;
      let lineCgst = 0;
      let lineSgst = 0;
      let lineIgst = 0;

      if (gstRate > 0) {
        if (isIntra) {
          lineCgst = Math.round((lineTaxable * (gstRate / 2) / 100) * 100) / 100;
          lineSgst = Math.round((lineTaxable * (gstRate / 2) / 100) * 100) / 100;
          lineTax = lineCgst + lineSgst;
        } else {
          lineIgst = Math.round((lineTaxable * gstRate / 100) * 100) / 100;
          lineTax = lineIgst;
        }
      }

      const lineTotal = lineTaxable + lineTax;

      gross += lineGross;
      discount += disc;
      taxable += lineTaxable;
      cgst += lineCgst;
      sgst += lineSgst;
      igst += lineIgst;

      calcs.push({
        hsnCode: product?.hsnCode || '',
        gstRate,
        taxAmount: lineTax,
        totalAmount: lineTotal,
      });
    }

    const additionalCharges = parseFloat(this.purchaseForm.get('additionalCharges')?.value) || 0;
    const totalTax = cgst + sgst + igst;
    const unroundedTotal = taxable + totalTax + additionalCharges;
    const roundedTotal = Math.round(unroundedTotal * 100) / 100;
    const integerTotal = Math.round(roundedTotal);
    const roundOff = Math.round((integerTotal - roundedTotal) * 100) / 100;

    this.itemCalculations.set(calcs);
    this.summary.set({
      gross,
      discount,
      taxable,
      cgst,
      sgst,
      igst,
      tax: totalTax,
      additionalCharges,
      roundOff,
      grandTotal: integerTotal,
    });
  }

  resetForm(): void {
    this.purchaseForm.reset({
      supplierId: null,
      supplierInvoiceNumber: '',
      warehouseId: 1,
      placeOfSupplyStateCode: this.companyStateCode(),
      purchaseDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      additionalCharges: 0,
      notes: '',
    });
    this.itemsArray.clear();
    this.addItem();
  }

  savePurchase(): void {
    if (this.purchaseForm.invalid || this.itemsArray.length === 0) {
      this.purchaseForm.markAllAsTouched();
      this.notify.error('Please complete all required fields correctly.');
      return;
    }

    this.isSubmitting.set(true);

    const fv = this.purchaseForm.value;
    const payload = {
      supplierId: Number(fv.supplierId),
      warehouseId: Number(fv.warehouseId),
      supplierInvoiceNumber: fv.supplierInvoiceNumber.trim(),
      purchaseDate: fv.purchaseDate,
      dueDate: fv.dueDate,
      placeOfSupplyStateCode: fv.placeOfSupplyStateCode,
      additionalCharges: Number(fv.additionalCharges || 0),
      notes: fv.notes || '',
      items: fv.items.map((it: any) => ({
        productId: Number(it.productId),
        quantity: Number(it.quantity),
        purchaseRate: Number(it.purchaseRate),
        discountAmount: Number(it.discountAmount || 0),
      })),
    };

    this.http.post<any>(`${environment.apiUrl}/purchases`, payload).subscribe({
      next: (res) => {
        this.isSubmitting.set(false);
        const bill = res?.data || res;
        this.notify.success(`Purchase Bill #${bill.billNumber || ''} created successfully! Inventory inwarded.`);
        this.router.navigate(['/purchases/bills']);
      },
      error: (err) => {
        this.isSubmitting.set(false);
        const msg = err.error?.message || 'Failed to create purchase bill.';
        this.notify.error(msg);
      },
    });
  }
}
