import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { environment } from '../../../environments/environment';

export interface AuditLogRecord {
  id: number;
  action: string;
  entityName: string;
  entityId?: number;
  newValues?: any;
  oldValues?: any;
  ipAddress?: string;
  createdAt: string;
  user?: { fullName: string; username: string };
}

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  templateUrl: './audit-logs.component.html',
  styleUrl: './audit-logs.component.css',
})
export class AuditLogsComponent implements OnInit {
  private http = inject(HttpClient);

  columns = ['timestamp', 'user', 'action', 'entity', 'details', 'ip'];
  logs = signal<AuditLogRecord[]>([]);
  isLoading = signal(true);
  page = signal(1);

  ngOnInit(): void {
    this.loadLogs();
  }

  loadLogs(): void {
    this.isLoading.set(true);
    this.http.get<any>(`${environment.apiUrl}/audit-logs?page=${this.page()}&limit=50`).subscribe({
      next: (res) => {
        this.isLoading.set(false);
        const data = res?.data?.data || res?.data || [];
        this.logs.set(data);
      },
      error: () => this.isLoading.set(false),
    });
  }

  setPage(p: number): void {
    if (p < 1) return;
    this.page.set(p);
    this.loadLogs();
  }

  formatChanges(log: AuditLogRecord): string {
    if (log.newValues) {
      return typeof log.newValues === 'object' ? JSON.stringify(log.newValues) : String(log.newValues);
    }
    if (log.oldValues) {
      return `Old: ${typeof log.oldValues === 'object' ? JSON.stringify(log.oldValues) : String(log.oldValues)}`;
    }
    return '—';
  }
}
