import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { permissionGuard } from './core/auth/permission.guard';
import { LayoutComponent } from './shared/components/layout/layout.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'sales/create',
        canActivate: [permissionGuard('INVOICE_CREATE_DRAFT')],
        loadComponent: () =>
          import('./features/sales/invoice-create/invoice-create.component').then(
            (m) => m.InvoiceCreateComponent,
          ),
      },
      {
        path: 'sales/invoices',
        canActivate: [permissionGuard('INVOICE_VIEW')],
        loadComponent: () =>
          import('./features/sales/invoice-list/invoice-list.component').then(
            (m) => m.InvoiceListComponent,
          ),
      },
      {
        path: 'sales/invoices/:id',
        canActivate: [permissionGuard('INVOICE_VIEW')],
        loadComponent: () =>
          import('./features/sales/invoice-detail/invoice-detail.component').then(
            (m) => m.InvoiceDetailComponent,
          ),
      },
      {
        path: 'sales/credit-notes',
        canActivate: [permissionGuard('SALES_RETURN_CREATE')],
        loadComponent: () =>
          import('./features/sales/credit-notes/credit-notes.component').then(
            (m) => m.CreditNotesComponent,
          ),
      },
      {
        path: 'inventory/products',
        canActivate: [permissionGuard('PRODUCTS_VIEW')],
        loadComponent: () =>
          import('./features/inventory/products/product-list.component').then(
            (m) => m.ProductListComponent,
          ),
      },
      {
        path: 'inventory/ledger',
        canActivate: [permissionGuard('INVENTORY_VIEW')],
        loadComponent: () =>
          import('./features/inventory/stock-movements/stock-movements.component').then(
            (m) => m.StockMovementsComponent,
          ),
      },
      {
        path: 'inventory/valuation',
        canActivate: [permissionGuard('INVENTORY_VIEW')],
        loadComponent: () =>
          import('./features/inventory/stock-valuation/stock-valuation.component').then(
            (m) => m.StockValuationComponent,
          ),
      },
      {
        path: 'customers',
        canActivate: [permissionGuard('CUSTOMERS_VIEW')],
        loadComponent: () =>
          import('./features/customers/customer-list.component').then(
            (m) => m.CustomerListComponent,
          ),
      },
      {
        path: 'suppliers',
        canActivate: [permissionGuard('SUPPLIERS_VIEW')],
        loadComponent: () =>
          import('./features/suppliers/supplier-list.component').then(
            (m) => m.SupplierListComponent,
          ),
      },
      {
        path: 'purchases/create',
        canActivate: [permissionGuard('PURCHASE_CREATE')],
        loadComponent: () =>
          import('./features/purchases/purchase-create/purchase-create.component').then(
            (m) => m.PurchaseCreateComponent,
          ),
      },
      {
        path: 'purchases/bills',
        canActivate: [permissionGuard('PURCHASE_VIEW')],
        loadComponent: () =>
          import('./features/purchases/purchase-list/purchase-list.component').then(
            (m) => m.PurchaseListComponent,
          ),
      },
      {
        path: 'payments',
        canActivate: [permissionGuard('PAYMENTS_VIEW')],
        loadComponent: () =>
          import('./features/payments/payment-management.component').then(
            (m) => m.PaymentManagementComponent,
          ),
      },
      {
        path: 'reports/gst',
        canActivate: [permissionGuard('REPORTS_VIEW_GST')],
        loadComponent: () =>
          import('./features/reports/gst-report.component').then((m) => m.GstReportComponent),
      },
      {
        path: 'users',
        canActivate: [permissionGuard('USERS_VIEW')],
        loadComponent: () =>
          import('./features/users/user-management.component').then(
            (m) => m.UserManagementComponent,
          ),
      },
      {
        path: 'audit-logs',
        canActivate: [permissionGuard('AUDIT_LOGS_VIEW')],
        loadComponent: () =>
          import('./features/audit-logs/audit-logs.component').then(
            (m) => m.AuditLogsComponent,
          ),
      },
      {
        path: 'settings',
        canActivate: [permissionGuard('SETTINGS_MANAGE')],
        loadComponent: () =>
          import('./features/settings/company-settings.component').then(
            (m) => m.CompanySettingsComponent,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
