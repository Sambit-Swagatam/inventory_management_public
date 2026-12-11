import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UserSession {
  id: number;
  companyId: number;
  username: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: UserSession;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  // Angular Signals for reactive application state
  readonly currentUser = signal<UserSession | null>(this.getStoredUser());
  readonly accessToken = signal<string | null>(this.getValidStoredToken());
  readonly isAuthenticated = computed(() => !!this.currentUser() && !!this.accessToken() && !this.isTokenExpired(this.accessToken()));

  private expiryTimerId: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    const token = this.accessToken();
    if (token) {
      this.scheduleAutoLogout(token);
    }
  }

  private getValidStoredToken(): string | null {
    const token = sessionStorage.getItem('access_token');
    if (!token) return null;
    if (this.isTokenExpired(token)) {
      sessionStorage.removeItem('access_token');
      sessionStorage.removeItem('user_session');
      return null;
    }
    return token;
  }

  isTokenExpired(token: string | null): boolean {
    if (!token) return true;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!payload?.exp) return false;
      return Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }

  private scheduleAutoLogout(token: string): void {
    this.clearExpiryTimer();
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!payload?.exp) return;
      const msUntilExpiry = payload.exp * 1000 - Date.now();
      if (msUntilExpiry <= 0) {
        this.clearSession();
        return;
      }
      this.expiryTimerId = setTimeout(() => {
        this.clearSession();
      }, msUntilExpiry);
    } catch {
      // Ignore malformed token
    }
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimerId !== null) {
      clearTimeout(this.expiryTimerId);
      this.expiryTimerId = null;
    }
  }

  private getStoredUser(): UserSession | null {
    const raw = sessionStorage.getItem('user_session');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  login(credentials: { usernameOrEmail: string; password: string }): Observable<AuthResponse> {
    return this.http.post<any>(`${environment.apiUrl}/auth/login`, credentials).pipe(
      map((res) => (res && res.data ? res.data : res)),
      tap((res: AuthResponse) => {
        this.setSession(res);
      }),
    );
  }

  refreshToken(): Observable<AuthResponse> {
    return this.http.post<any>(`${environment.apiUrl}/auth/refresh`, {}, { withCredentials: true }).pipe(
      map((res) => (res && res.data ? res.data : res)),
      tap((res: AuthResponse) => {
        this.setSession(res);
      }),
    );
  }

  logout(): void {
    this.http.post(`${environment.apiUrl}/auth/logout`, {}, { withCredentials: true }).subscribe({
      complete: () => this.clearSession(),
      error: () => this.clearSession(),
    });
  }

  private setSession(res: any): void {
    const data = res?.data || res;
    if (!data?.accessToken || !data?.user) return;
    sessionStorage.setItem('access_token', data.accessToken);
    sessionStorage.setItem('user_session', JSON.stringify(data.user));
    this.accessToken.set(data.accessToken);
    this.currentUser.set(data.user);
    this.scheduleAutoLogout(data.accessToken);
  }

  clearSession(): void {
    this.clearExpiryTimer();
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('user_session');
    this.accessToken.set(null);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  hasPermission(permission: string): boolean {
    const user = this.currentUser();
    if (!user) return false;
    if (user.roles.includes('SUPER_ADMIN')) return true;
    return user.permissions.includes(permission);
  }

  hasRole(role: string): boolean {
    const user = this.currentUser();
    if (!user) return false;
    if (user.roles.includes('SUPER_ADMIN')) return true;
    return user.roles.includes(role);
  }
}
