import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { InrCurrencyPipe } from '../../../shared/pipes/inr-currency.pipe';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    InrCurrencyPipe,
  ],
  templateUrl: './product-list.component.html',
  styleUrl: './product-list.component.css',
})
export class ProductListComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private notify = inject(NotificationService);
  protected authService = inject(AuthService);

  columns = ['sku', 'name', 'category', 'hsn', 'gstRate', 'stock', 'sellingRate', 'actions'];

  products = signal<any[]>([]);
  categories = signal<any[]>([]);
  units = signal<any[]>([]);
  isLoading = signal(true);

  showProductForm = signal(false);
  editingProductId = signal<number | null>(null);
  showCategoryForm = signal(false);

  selectedProduct = signal<any | null>(null);
  priceComparison = signal<any[]>([]);
  showNewRevisionForm = signal(false);

  productForm = this.fb.group({
    sku: ['', [Validators.required]],
    name: ['', [Validators.required]],
    categoryId: [null, [Validators.required]],
    unitId: [null, [Validators.required]],
    brand: [''],
    description: [''],
    hsnCode: ['', [Validators.required]],
    barcode: [''],
    gstRate: [18, [Validators.required]],
    minStockLevel: [0, [Validators.min(0)]],
    initialStock: [0, [Validators.min(0)]],
    initialPurchaseRate: [0, [Validators.required, Validators.min(0.01)]],
    initialSellingRate: [0, [Validators.required, Validators.min(0.01)]],
  });

  categoryForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(255)]],
  });

  revisionForm = this.fb.group({
    effectiveFrom: [new Date().toISOString().split('T')[0], [Validators.required]],
    purchaseRate: [0, [Validators.required, Validators.min(0.01)]],
    sellingRate: [0, [Validators.required, Validators.min(0.01)]],
    changeReason: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.loadProducts();
    this.loadCategories();
    this.loadUnits();
  }

  loadUnits(): void {
    this.http.get<{ data: any[] }>(`${environment.apiUrl}/products/units`).subscribe({
      next: (res) => this.units.set(res.data || res),
    });
  }

  loadProducts(search?: string, categoryId?: number, gstRate?: number): void {
    this.isLoading.set(true);
    let url = `${environment.apiUrl}/products?limit=100`;
    if (search) url += `&search=${encodeURIComponent(search)}`;
    if (categoryId) url += `&categoryId=${categoryId}`;
    if (gstRate !== undefined && gstRate !== null) url += `&gstRate=${gstRate}`;

    this.http.get<{ data: any[] }>(url).subscribe({
      next: (res) => {
        this.products.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadCategories(): void {
    this.http.get<{ data: any[] }>(`${environment.apiUrl}/products/categories`).subscribe({
      next: (res) => this.categories.set(res.data || res),
    });
  }

  getActivePrice(product: any) {
    if (!product.prices || product.prices.length === 0) return null;
    return product.prices.find((p: any) => p.isActive) || product.prices[0];
  }

  onSearch(query: string): void {
    this.loadProducts(query);
  }

  onCategoryFilter(catId: any): void {
    this.loadProducts(undefined, catId || undefined);
  }

  onGstFilter(rate: any): void {
    this.loadProducts(undefined, undefined, rate !== null ? rate : undefined);
  }

  openPriceHistory(product: any): void {
    this.selectedProduct.set(product);
    this.showNewRevisionForm.set(false);

    const activeP = this.getActivePrice(product);
    this.revisionForm.patchValue({
      purchaseRate: activeP ? parseFloat(activeP.purchaseRate) : 0,
      sellingRate: activeP ? parseFloat(activeP.sellingRate) : 0,
      changeReason: '',
    });

    this.http.get<{ data: any[] }>(`${environment.apiUrl}/pricing/comparison/${product.id}`).subscribe({
      next: (res) => this.priceComparison.set(res.data || res),
    });
  }

  submitPriceRevision(productId: number): void {
    if (this.revisionForm.invalid) return;

    const payload = {
      productId,
      ...this.revisionForm.getRawValue(),
    };

    this.http.post<{ data: any }>(`${environment.apiUrl}/pricing/revisions`, payload).subscribe({
      next: () => {
        this.notify.success('Price revision applied! Old invoices remain untouched.');
        this.showNewRevisionForm.set(false);
        this.openPriceHistory(this.selectedProduct());
        this.loadProducts();
      },
    });
  }

  exportExcel(): void {
    window.open(`${environment.apiUrl}/products/export/excel`, '_blank');
  }

  openAddProductDialog(): void {
    this.editingProductId.set(null);
    this.productForm.get('initialPurchaseRate')?.setValidators([Validators.required, Validators.min(0.01)]);
    this.productForm.get('initialSellingRate')?.setValidators([Validators.required, Validators.min(0.01)]);
    this.productForm.get('initialPurchaseRate')?.updateValueAndValidity();
    this.productForm.get('initialSellingRate')?.updateValueAndValidity();
    this.productForm.reset({
      sku: '',
      name: '',
      categoryId: this.categories()[0]?.id || null,
      unitId: this.units()[0]?.id || null,
      brand: '',
      description: '',
      hsnCode: '',
      barcode: '',
      gstRate: 18,
      minStockLevel: 0,
      initialStock: 0,
      initialPurchaseRate: 0,
      initialSellingRate: 0,
    });
    this.showProductForm.set(true);
  }

  openEditProduct(p: any): void {
    this.editingProductId.set(p.id);
    this.productForm.get('initialPurchaseRate')?.clearValidators();
    this.productForm.get('initialSellingRate')?.clearValidators();
    this.productForm.get('initialPurchaseRate')?.updateValueAndValidity();
    this.productForm.get('initialSellingRate')?.updateValueAndValidity();
    this.productForm.patchValue({
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      unitId: p.unitId,
      brand: p.brand || '',
      description: p.description || '',
      hsnCode: p.hsnCode,
      barcode: p.barcode || '',
      gstRate: parseFloat(p.gstRate || '18'),
      minStockLevel: parseFloat(p.minStockLevel || '0'),
    });
    this.showProductForm.set(true);
  }

  saveProduct(): void {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const val = this.productForm.getRawValue();
    const id = this.editingProductId();

    if (id) {
      // Update
      const updatePayload = {
        name: val.name,
        categoryId: Number(val.categoryId),
        unitId: Number(val.unitId),
        brand: val.brand || null,
        description: val.description || null,
        hsnCode: val.hsnCode,
        barcode: val.barcode || null,
        gstRate: Number(val.gstRate),
        minStockLevel: Number(val.minStockLevel || 0),
      };

      this.http.put<{ data: any }>(`${environment.apiUrl}/products/${id}`, updatePayload).subscribe({
        next: () => {
          this.notify.success('Product updated successfully!');
          this.showProductForm.set(false);
          this.loadProducts();
        },
      });
    } else {
      // Create
      const createPayload = {
        sku: val.sku!.trim().toUpperCase(),
        name: val.name!.trim(),
        categoryId: Number(val.categoryId),
        unitId: Number(val.unitId),
        brand: val.brand || null,
        description: val.description || null,
        hsnCode: val.hsnCode!.trim(),
        barcode: val.barcode || null,
        gstRate: Number(val.gstRate),
        minStockLevel: Number(val.minStockLevel || 0),
        initialStock: Number(val.initialStock || 0),
        initialPurchaseRate: Number(val.initialPurchaseRate || 0),
        initialSellingRate: Number(val.initialSellingRate || 0),
      };

      this.http.post<{ data: any }>(`${environment.apiUrl}/products`, createPayload).subscribe({
        next: () => {
          this.notify.success('Product created successfully with opening stock and active pricing!');
          this.showProductForm.set(false);
          this.loadProducts();
        },
      });
    }
  }

  openCategoryModal(): void {
    this.categoryForm.reset({ name: '', description: '' });
    this.showCategoryForm.set(true);
  }

  closeCategoryModal(): void {
    this.showCategoryForm.set(false);
  }

  saveCategory(): void {
    if (this.categoryForm.invalid) return;

    this.http.post<{ data: any }>(`${environment.apiUrl}/products/categories`, this.categoryForm.value).subscribe({
      next: () => {
        this.notify.success('Category created successfully!');
        this.closeCategoryModal();
        this.categoryForm.reset();
        this.loadCategories();
      },
    });
  }
}
