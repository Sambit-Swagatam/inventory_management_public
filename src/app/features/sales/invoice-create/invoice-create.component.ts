import { Component, OnInit, inject, signal, computed } from "@angular/core";
import { CommonModule } from "@angular/common";
import {
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { HttpClient } from "@angular/common/http";
import { Router, RouterModule } from "@angular/router";
import { MatCardModule } from "@angular/material/card";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatButtonModule } from "@angular/material/button";
import { MatIconModule } from "@angular/material/icon";
import { MatDividerModule } from "@angular/material/divider";
import { MatDialogModule, MatDialog } from "@angular/material/dialog";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatTableModule } from "@angular/material/table";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { InrCurrencyPipe } from "../../../shared/pipes/inr-currency.pipe";
import { NotificationService } from "../../../core/services/notification.service";
import { environment } from "../../../../environments/environment";

export interface ProductCatalogItem {
  id: number;
  sku: string;
  name: string;
  hsnCode: string;
  gstRate: string;
  currentStock: string;
  unit?: { code: string };
  prices?: { sellingRate: string; purchaseRate: string }[];
}

export interface CustomerOption {
  id: number;
  customerName: string;
  gstin?: string;
  stateCode: string;
  stateName: string;
  billingAddress: string;
  shippingAddress?: string;
}

@Component({
  selector: "app-invoice-create",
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
    MatDialogModule,
    MatCheckboxModule,
    MatTableModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './invoice-create.component.html',
  styleUrl: './invoice-create.component.css',
})
export class InvoiceCreateComponent implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private router = inject(Router);
  private notify = inject(NotificationService);

  customers = signal<CustomerOption[]>([]);
  products = signal<ProductCatalogItem[]>([]);
  states = signal<{ stateCode: string; stateName: string }[]>([]);
  companyStateCode = signal("21"); // Default Odisha

  isSubmitting = signal(false);

  invoiceForm: FormGroup = this.fb.group({
    customerId: [null, [Validators.required]],
    placeOfSupplyStateCode: ["21", [Validators.required]],
    placeOfSupplyStateName: ["Odisha", [Validators.required]],
    invoiceType: ["TAX_INVOICE", [Validators.required]],
    invoiceDate: [
      new Date().toISOString().split("T")[0],
      [Validators.required],
    ],
    dueDate: [
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      [Validators.required],
    ],
    warehouseId: [1, [Validators.required]],
    notes: ["Thank you for your business!"],
    termsAndConditions: [
      "Goods once sold are subject to standard return policy. Overdue interest @ 18% p.a.",
    ],
    items: this.fb.array([]),
  });

  get itemsArray(): FormArray {
    return this.invoiceForm.get("items") as FormArray;
  }

  // Reactive Signals for calculations
  isIntraState = computed(() => {
    return (
      this.invoiceForm?.get("placeOfSupplyStateCode")?.value ===
      this.companyStateCode()
    );
  });

  // Dynamic reactive line item calculations
  computedLineTotals = signal<any[]>([]);
  invoiceSummary = signal({
    grossTotal: 0,
    totalDiscount: 0,
    totalTaxable: 0,
    totalCgst: 0,
    totalSgst: 0,
    totalIgst: 0,
    roundOff: 0,
    grandTotal: 0,
  });

  ngOnInit(): void {
    this.loadMasterData();
    this.addItemRow(); // Initial first row
  }

  loadMasterData(): void {
    // 1. Load Customers
    this.http
      .get<{
        data: CustomerOption[];
      }>(`${environment.apiUrl}/customers?limit=100`)
      .subscribe({
        next: (res) => this.customers.set(res.data),
      });

    // 2. Load Products Catalog with active prices
    this.http
      .get<{
        data: ProductCatalogItem[];
      }>(`${environment.apiUrl}/products?limit=100&isActive=true`)
      .subscribe({
        next: (res) => this.products.set(res.data),
      });

    // 3. Load States
    this.http
      .get<{ data: any[] }>(`${environment.apiUrl}/company/states`)
      .subscribe({
        next: (res) => this.states.set(res.data || res),
      });

    // 4. Load Company State Code
    this.http
      .get<{ data: any }>(`${environment.apiUrl}/company/profile`)
      .subscribe({
        next: (res) => {
          if (res.data?.stateCode) {
            this.companyStateCode.set(res.data.stateCode);
          }
        },
      });
  }

  createItemRow(): FormGroup {
    return this.fb.group({
      productId: [null, [Validators.required]],
      productName: [""],
      sku: [""],
      hsnCode: [""],
      currentStock: [0],
      unitName: ["PCS"],
      quantity: [1, [Validators.required, Validators.min(0.001)]],
      unitPrice: [0, [Validators.required, Validators.min(0.01)]],
      originalApplicableRate: [0],
      isRateOverridden: [false],
      discountPercentage: [0, [Validators.min(0), Validators.max(100)]],
      discountAmount: [0, [Validators.min(0)]],
      gstRate: [18],
    });
  }

  addItemRow(): void {
    this.itemsArray.push(this.createItemRow());
    this.recalculateTotals();
  }

  removeItemRow(index: number): void {
    if (this.itemsArray.length > 1) {
      this.itemsArray.removeAt(index);
      this.recalculateTotals();
    }
  }

  onCustomerSelected(customerId: number): void {
    const cust = this.customers().find((c) => c.id === customerId);
    if (cust) {
      this.invoiceForm.patchValue({
        placeOfSupplyStateCode: cust.stateCode,
        placeOfSupplyStateName: cust.stateName,
      });
      this.recalculateTotals();
    }
  }

  onPlaceOfSupplyChanged(stateCode: string): void {
    const stateObj = this.states().find((s) => s.stateCode === stateCode);
    if (stateObj) {
      this.invoiceForm.patchValue({
        placeOfSupplyStateName: stateObj.stateName,
      });
      this.recalculateTotals();
    }
  }

  onDateChanged(): void {
    // When date changes, refresh applicable prices for all selected products
    const invoiceDate = this.invoiceForm.get("invoiceDate")?.value;
    for (let i = 0; i < this.itemsArray.length; i++) {
      const pId = this.itemsArray.at(i).get("productId")?.value;
      if (pId) {
        this.fetchApplicableRate(i, pId, invoiceDate);
      }
    }
  }

  onProductSelected(rowIndex: number, productId: number): void {
    const prod = this.products().find((p) => p.id === productId);
    if (!prod) return;

    const row = this.itemsArray.at(rowIndex);
    const invoiceDate = this.invoiceForm.get("invoiceDate")?.value;

    row.patchValue({
      productName: prod.name,
      sku: prod.sku,
      hsnCode: prod.hsnCode,
      currentStock: parseFloat(prod.currentStock || "0"),
      unitName: prod.unit ? prod.unit.code : "PCS",
      gstRate: parseFloat(prod.gstRate || "18"),
      isRateOverridden: false,
    });

    this.fetchApplicableRate(rowIndex, productId, invoiceDate);
  }

  fetchApplicableRate(rowIndex: number, productId: number, date: string): void {
    this.http
      .get<{
        data: any;
      }>(`${environment.apiUrl}/pricing/applicable/${productId}?date=${date}`)
      .subscribe({
        next: (res) => {
          const rate = parseFloat(res.data?.sellingRate || "0");
          const row = this.itemsArray.at(rowIndex);
          row.patchValue({
            unitPrice: rate,
            originalApplicableRate: rate,
            isRateOverridden: false,
          });
          this.recalculateTotals();
        },
      });
  }

  onRateOverridden(rowIndex: number): void {
    const row = this.itemsArray.at(rowIndex);
    const curRate = parseFloat(row.get("unitPrice")?.value || 0);
    const origRate = parseFloat(row.get("originalApplicableRate")?.value || 0);

    row.patchValue(
      { isRateOverridden: curRate !== origRate },
      { emitEvent: false },
    );
    this.recalculateTotals();
  }

  /**
   * High-precision Reactive Calculations using Signals
   */
  recalculateTotals(): void {
    const isIntra = this.isIntraState();
    const isNonGst =
      this.invoiceForm.get("invoiceType")?.value === "BILL_OF_SUPPLY";

    let sumGross = 0;
    let sumDiscount = 0;
    let sumTaxable = 0;
    let sumCgst = 0;
    let sumSgst = 0;
    let sumIgst = 0;

    const lineCalculations: any[] = [];

    for (let i = 0; i < this.itemsArray.length; i++) {
      const row = this.itemsArray.at(i).value;
      const qty = parseFloat(row.quantity) || 0;
      const rate = parseFloat(row.unitPrice) || 0;
      const discPercent = parseFloat(row.discountPercentage) || 0;
      const gstRate = parseFloat(row.gstRate) || 0;

      const gross = qty * rate;
      const discount = (gross * discPercent) / 100;
      const taxable = gross - discount;

      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      if (!isNonGst && gstRate > 0) {
        if (isIntra) {
          cgst = (taxable * (gstRate / 2)) / 100;
          sgst = (taxable * (gstRate / 2)) / 100;
        } else {
          igst = (taxable * gstRate) / 100;
        }
      }

      const lineTax = cgst + sgst + igst;
      const total = taxable + lineTax;

      sumGross += gross;
      sumDiscount += discount;
      sumTaxable += taxable;
      sumCgst += cgst;
      sumSgst += sgst;
      sumIgst += igst;

      lineCalculations.push({
        taxableAmount: taxable,
        taxAmount: lineTax,
        totalAmount: total,
      });
    }

    const unroundedTotal = sumTaxable + sumCgst + sumSgst + sumIgst;
    const roundedGrandTotal = Math.round(unroundedTotal);
    const roundOff = roundedGrandTotal - unroundedTotal;

    this.computedLineTotals.set(lineCalculations);
    this.invoiceSummary.set({
      grossTotal: sumGross,
      totalDiscount: sumDiscount,
      totalTaxable: sumTaxable,
      totalCgst: sumCgst,
      totalSgst: sumSgst,
      totalIgst: sumIgst,
      roundOff,
      grandTotal: roundedGrandTotal,
    });
  }

  saveInvoice(finalizeNow: boolean): void {
    if (this.invoiceForm.invalid) {
      this.notify.error("Please complete all required fields correctly");
      return;
    }

    this.isSubmitting.set(true);
    const formVal = this.invoiceForm.getRawValue();

    const payload = {
      ...formVal,
      finalizeNow,
      items: formVal.items.map((it: any) => ({
        productId: it.productId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        isRateOverridden: it.isRateOverridden,
        discountPercentage: it.discountPercentage,
      })),
    };

    this.http
      .post<{ data: any }>(`${environment.apiUrl}/sales-invoices`, payload)
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          const inv = res.data;
          if (finalizeNow) {
            this.notify.success(
              `Invoice #${inv.invoiceNumber} generated! Choose A4 or Thermal print.`,
            );
            this.router.navigate(["/sales/invoices", inv.id]);
          } else {
            this.notify.success(`Draft Invoice saved successfully.`);
            this.router.navigate(["/sales/invoices"]);
          }
        },
        error: () => {
          this.isSubmitting.set(false);
        },
      });
  }

  resetForm(): void {
    this.invoiceForm.reset({
      customerId: null,
      placeOfSupplyStateCode: this.companyStateCode(),
      placeOfSupplyStateName: "Odisha",
      invoiceType: "TAX_INVOICE",
      invoiceDate: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      warehouseId: 1,
      notes: "Thank you for your business!",
      termsAndConditions:
        "Goods once sold are subject to standard return policy. Overdue interest @ 18% p.a.",
    });
    this.itemsArray.clear();
    this.addItemRow();
  }
}
