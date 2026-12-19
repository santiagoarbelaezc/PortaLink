import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Observable, tap, of } from 'rxjs';
import { Router } from '@angular/router';

export interface LoginResponse {
  token: string;
  token_type?: string;
  expires_in?: number;
  expires_at?: string;
  usuario: {
    nombre: string;
    rol: string;
    email?: string;
    telefono?: string;
  };
}

export interface RememberedAccount {
  email: string;
  nombre: string;
  rol: string;
  telefono?: string;
  rememberedAt: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private readonly TOKEN_KEY = 'portalink_jwt_token';
  private readonly TOKEN_EXPIRY_KEY = 'portalink_token_expires_at';
  private readonly TOKEN_DURATION_KEY = 'portalink_token_duration';
  private readonly USER_KEY = 'portalink_user';
  private readonly REMEMBERED_KEY = 'portalink_remembered_account';

  private isRedirectingToLogin = false;

  // State
  isAuthenticated = signal<boolean>(this.hasToken());
  currentUser = signal<any>(this.getUser());

  constructor() {
    this.validateSessionOnBoot();
  }

  /** Ensures invalid or expired tokens in localStorage are cleared upon app startup */
  private validateSessionOnBoot(): void {
    const rawToken = this.getRawToken();
    if (rawToken && this.isTokenExpired(rawToken)) {
      this.clearSession(false);
    }
  }

  /** Gets remembered account if stored in localStorage */
  getRememberedAccount(): RememberedAccount | null {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(this.REMEMBERED_KEY);
      if (raw) {
        try {
          return JSON.parse(raw) as RememberedAccount;
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  /** Stores account info to remember for password-only login */
  saveRememberedAccount(user: any): void {
    if (typeof localStorage !== 'undefined' && user && user.email) {
      const account: RememberedAccount = {
        email: user.email,
        nombre: user.nombre || '',
        rol: user.rol || '',
        telefono: user.telefono,
        rememberedAt: Date.now()
      };
      localStorage.setItem(this.REMEMBERED_KEY, JSON.stringify(account));
    }
  }

  /** Removes the remembered account from localStorage */
  forgetRememberedAccount(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(this.REMEMBERED_KEY);
    }
  }

  login(payload: any, remember: boolean = true): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, payload).pipe(
      tap(res => {
        this.setSession(res.token, res.usuario, res.expires_at, res.expires_in);
        if (remember) {
          const userToSave = { ...res.usuario, email: res.usuario?.email || payload.email };
          this.saveRememberedAccount(userToSave);
        } else {
          this.forgetRememberedAccount();
        }
      })
    );
  }

  register(payload: any): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/auth/register`, payload).pipe(
      tap(res => {
        if (res && res.token && res.usuario) {
          this.setSession(res.token, res.usuario, res.expires_at, res.expires_in);
          const userToSave = { ...res.usuario, email: res.usuario?.email || payload.email };
          this.saveRememberedAccount(userToSave);
        }
      })
    );
  }

  verifyEmail(token: string): Observable<{ message: string }> {
    return this.http.get<{ message: string }>(`${environment.apiUrl}/auth/verify-email?token=${token}`);
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${environment.apiUrl}/auth/forgot-password`, { email });
  }

  resetPassword(payload: { token: string; newPassword: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${environment.apiUrl}/auth/reset-password`, payload);
  }

  getCaptcha(): Observable<{ id: string; svg: string }> {
    return this.http.get<{ id: string; svg: string }>(`${environment.apiUrl}/auth/captcha`);
  }

  logout(redirect = true, queryParams?: any): void {
    this.clearSession(true);
    if (redirect) {
      this.router.navigate(['/login'], queryParams ? { queryParams } : undefined);
    }
  }

  /** Clears auth state and storage without forcing navigation */
  logoutSilent(): void {
    this.clearSession(true);
  }

  /** Clears token and user state from localStorage and reactive signals */
  clearSession(notify = true): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.TOKEN_EXPIRY_KEY);
      localStorage.removeItem(this.TOKEN_DURATION_KEY);
      localStorage.removeItem(this.USER_KEY);
      localStorage.removeItem('portalink_cached_finances');
      localStorage.removeItem('portalink_copilot_chat');
      localStorage.removeItem('portalink_lib_tabs');
      localStorage.removeItem('portalink_lib_active_tab_id');
      localStorage.setItem('portalink_admin_theme', 'light');
      if (notify) {
        window.dispatchEvent(new CustomEvent('auth-change'));
      }
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('portalink_cached_finances');
      sessionStorage.removeItem('portalink_copilot_chat');
    }
    this.isAuthenticated.set(false);
    this.currentUser.set(null);
  }

  /** Handles session expiration with debounced redirection when in protected views */
  handleSessionExpiration(): void {
    this.clearSession(true);
    const currentUrl = this.router.url;

    if (this.isProtectedRoute(currentUrl) && !this.isRedirectingToLogin) {
      this.isRedirectingToLogin = true;
      this.router.navigate(['/login'], {
        queryParams: { expired: '1', returnUrl: currentUrl }
      }).finally(() => {
        setTimeout(() => {
          this.isRedirectingToLogin = false;
        }, 1200);
      });
    }
  }

  isProtectedRoute(url?: string): boolean {
    const checkUrl = url || this.router.url;
    return checkUrl.includes('/admin') || checkUrl.includes('/perfil');
  }

  private setSession(token: string, user: any, expiresAt?: string, expiresIn?: number): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.TOKEN_KEY, token);
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
      this.storeTokenExpiry(expiresAt, expiresIn);
      window.dispatchEvent(new CustomEvent('auth-change'));
    }
    this.isAuthenticated.set(true);
    this.currentUser.set(user);
  }

  private storeTokenExpiry(expiresAt?: string, expiresIn?: number): void {
    if (typeof localStorage === 'undefined') return;
    let expSeconds: number | null = null;

    if (typeof expiresAt === 'string' && expiresAt.trim()) {
      const parsedMs = Date.parse(expiresAt);
      if (!Number.isNaN(parsedMs)) {
        expSeconds = Math.floor(parsedMs / 1000);
      }
    }

    if (expSeconds === null && typeof expiresIn === 'number' && expiresIn > 0) {
      expSeconds = Math.floor(Date.now() / 1000) + Math.floor(expiresIn);
    }

    if (expSeconds !== null) {
      localStorage.setItem(this.TOKEN_EXPIRY_KEY, String(expSeconds));
      const duration = typeof expiresIn === 'number' && expiresIn > 0
        ? Math.floor(expiresIn)
        : Math.max(60, expSeconds - Math.floor(Date.now() / 1000));
      localStorage.setItem(this.TOKEN_DURATION_KEY, String(duration));
    } else {
      localStorage.removeItem(this.TOKEN_EXPIRY_KEY);
      localStorage.removeItem(this.TOKEN_DURATION_KEY);
    }
  }

  /** Syncs active token expiration from /api/auth/verify for opaque Sanctum tokens */
  syncSessionExpiry(): Observable<{ valid: boolean; expires_at?: string; expires_in?: number }> {
    return this.http.get<{ valid: boolean; expires_at?: string; expires_in?: number }>(`${environment.apiUrl}/auth/verify`).pipe(
      tap(res => {
        if (res?.valid && (res.expires_at || res.expires_in)) {
          this.storeTokenExpiry(res.expires_at, res.expires_in);
        }
      })
    );
  }

  getSessionTotalDuration(): number {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(this.TOKEN_DURATION_KEY);
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) {
          return parsed;
        }
      }
    }
    return 12 * 3600;
  }

  /** Direct read from localStorage without validation */
  getRawToken(): string | null {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(this.TOKEN_KEY);
    }
    return null;
  }

  /** Returns valid JWT token or null if missing/expired (auto-purges if expired) */
  getToken(): string | null {
    const token = this.getRawToken();
    if (!token) {
      return null;
    }
    if (this.isTokenExpired(token)) {
      this.clearSession(false);
      return null;
    }
    return token;
  }

  /** Checks whether a valid, non-expired token exists */
  hasToken(): boolean {
    return !!this.getToken();
  }

  /** Alias for hasToken with explicit name */
  hasValidToken(): boolean {
    return this.hasToken();
  }

  private getUser(): any {
    if (!this.hasToken()) {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(this.USER_KEY);
      }
      return null;
    }
    if (typeof localStorage !== 'undefined') {
      const userStr = localStorage.getItem(this.USER_KEY);
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (!user.email || !user.telefono) {
            const token = this.getToken();
            if (token) {
              const parts = token.split('.');
              if (parts.length >= 2) {
                const base64Url = parts[1];
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                const decoded = JSON.parse(atob(base64));
                if (decoded) {
                  let updated = false;
                  if (decoded.email && !user.email) {
                    user.email = decoded.email;
                    updated = true;
                  }
                  if (decoded.telefono && !user.telefono) {
                    user.telefono = decoded.telefono;
                    updated = true;
                  }
                  if (updated) {
                    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
                  }
                }
              }
            }
          }
          return user;
        } catch (e) {
          return null;
        }
      }
    }
    return null;
  }

  getTokenExpiry(rawToken?: string | null): number | null {
    const token = rawToken !== undefined ? rawToken : this.getRawToken();
    if (!token) return null;

    if (this.isSanctumToken(token)) {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(this.TOKEN_EXPIRY_KEY);
        if (stored) {
          const parsed = Number(stored);
          if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
          }
        }
      }
      return null;
    }

    try {
      const parts = token.split('.');
      if (parts.length < 2) return null;
      const base64Url = parts[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const payload = JSON.parse(jsonPayload);
      return typeof payload.exp === 'number' ? payload.exp : null;
    } catch {
      return null;
    }
  }

  /** Checks whether token is a Laravel Sanctum opaque personal access token (e.g. "12|abc...") */
  isSanctumToken(token: string): boolean {
    return /^\d+\|[A-Za-z0-9]+$/.test(token.trim());
  }

  isTokenExpired(rawToken?: string | null): boolean {
    const token = rawToken !== undefined ? rawToken : this.getRawToken();
    if (!token) return true;
    const exp = this.getTokenExpiry(token);
    if (this.isSanctumToken(token)) {
      if (!exp) return false;
      const now = Math.floor(Date.now() / 1000);
      return exp <= (now + 5);
    }
    if (!exp) return true;
    const now = Math.floor(Date.now() / 1000);
    // Buffer de 5 segundos para prevenir condiciones de carrera en tránsito
    return exp <= (now + 5);
  }

  getUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${environment.apiUrl}/auth/users`);
  }

  changePassword(currentPassword: string, newPassword: string): Observable<{message: string}> {
    return this.http.put<{message: string}>(`${environment.apiUrl}/auth/password`, { currentPassword, newPassword });
  }

  updateProfile(nombre: string, email: string, telefono: string): Observable<LoginResponse> {
    return this.http.put<LoginResponse>(`${environment.apiUrl}/auth/profile`, { nombre, email, telefono }).pipe(
      tap(res => {
        if (res?.token) {
          this.setSession(res.token, res.usuario, res.expires_at, res.expires_in);
        }
        if (this.getRememberedAccount()) {
          this.saveRememberedAccount({ ...res.usuario, email, nombre, telefono });
        }
      })
    );
  }

  updateUserRole(userId: number, rol: string): Observable<any> {
    return this.http.put<any>(`${environment.apiUrl}/auth/users/${userId}/role`, { rol });
  }

  deleteUser(userId: number): Observable<any> {
    return this.http.delete<any>(`${environment.apiUrl}/auth/users/${userId}`);
  }
}
