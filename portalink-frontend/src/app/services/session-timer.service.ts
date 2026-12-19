import { Injectable, inject, OnDestroy } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class SessionTimerService implements OnDestroy {
  private authService = inject(AuthService);
  private timerInterval: any;
  private syncInFlight = false;
  private lastSyncedToken: string | null = null;
  private readonly onAuthChange = () => {
    this.lastSyncedToken = null;
    this.syncInFlight = false;
    this.start();
  };

  sessionTimeLeft$ = new BehaviorSubject<number>(0);
  sessionProgress$ = new BehaviorSubject<number>(0);
  sessionExpiresAt$ = new BehaviorSubject<Date | null>(null);
  sessionExpired$ = new Subject<void>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('auth-change', this.onAuthChange);
    }
    this.start();
  }

  start(): void {
    this.stop();
    this.checkSession();
    this.timerInterval = setInterval(() => {
      this.checkSession();
    }, 1000);
  }

  stop(): void {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  private checkSession(): void {
    const rawToken = this.authService.getRawToken();
    if (!rawToken || !this.authService.hasValidToken()) {
      this.sessionTimeLeft$.next(0);
      this.sessionProgress$.next(0);
      this.sessionExpiresAt$.next(null);
      return;
    }

    const exp = this.authService.getTokenExpiry(rawToken);
    if (!exp) {
      this.sessionTimeLeft$.next(0);
      this.sessionProgress$.next(0);
      this.sessionExpiresAt$.next(null);

      if (this.authService.isSanctumToken(rawToken) && !this.syncInFlight && this.lastSyncedToken !== rawToken) {
        this.syncInFlight = true;
        this.lastSyncedToken = rawToken;
        this.authService.syncSessionExpiry().subscribe({
          next: () => {
            this.syncInFlight = false;
            this.checkSession();
          },
          error: () => {
            this.syncInFlight = false;
          }
        });
      }
      return;
    }

    const now = Math.floor(Date.now() / 1000);
    const timeLeft = exp - now;

    if (timeLeft <= 0) {
      this.sessionTimeLeft$.next(0);
      this.sessionProgress$.next(0);
      this.sessionExpiresAt$.next(null);
      this.stop();
      this.authService.handleSessionExpiration();
      this.sessionExpired$.next();
    } else {
      const total = Math.max(timeLeft, this.authService.getSessionTotalDuration());
      const pct = Math.min(100, Math.max(0, (timeLeft / total) * 100));
      this.sessionTimeLeft$.next(timeLeft);
      this.sessionProgress$.next(pct);
      this.sessionExpiresAt$.next(new Date(exp * 1000));
    }
  }

  ngOnDestroy(): void {
    this.stop();
    if (typeof window !== 'undefined') {
      window.removeEventListener('auth-change', this.onAuthChange);
    }
  }
}
