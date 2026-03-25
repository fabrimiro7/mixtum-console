import { Injectable, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';

import { PermissionService } from './permission.service';
import { environment } from '../../../environments/environments';

export interface UserProfile {
  id: string | number;
  username: string;
  email: string;
  permission: number;
  roles: string[];
  anagraficaId: number | string | null;
}

/** Headless login: access_token in body, refresh in httpOnly cookie */
interface HeadlessLoginResponse {
  token?: string;
  access_token?: string;
  expires_in?: number;
  data?: { user?: Record<string, unknown>; flows?: HeadlessFlow[] };
  message?: string;
  status?: number;
  meta?: {
    access_token?: string;
    refresh_token?: string;
    is_authenticated?: boolean;
  };
}

interface RefreshResponse {
  token?: string;
  access_token?: string;
  message?: string;
}

export interface HeadlessFlow {
  id: string;
  is_pending?: boolean;
}

function findPendingVerifyEmailFlow(flows: HeadlessFlow[] | undefined): boolean {
  return !!flows?.some(f => f.id === 'verify_email' && f.is_pending);
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private baseUrl = environment.production ? environment.apiUrl : environment.localUrl;
  private http = inject(HttpClient);
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private permissionService = inject(PermissionService);

  /** Access token only in memory (no localStorage) */
  private accessToken: string | null = null;
  private currentUserProfile: UserProfile | null = null;

  private isAuthenticatedSubject = new BehaviorSubject<boolean>(false);
  private currentUserSubject = new BehaviorSubject<UserProfile | null>(null);

  public isAuthenticated$: Observable<boolean> = this.isAuthenticatedSubject.asObservable();
  public currentUser$: Observable<UserProfile | null> = this.currentUserSubject.asObservable();

  /** Headless auth endpoints (refresh token in httpOnly cookie) */
  private readonly loginUrl = `${this.baseUrl}/api/v1/accounts/auth/login/`;
  private readonly refreshUrl = `${this.baseUrl}/api/v1/accounts/auth/refresh/`;
  private readonly signupUrl = `${this.baseUrl}/api/v1/accounts/auth/signup/`;
  private readonly confirmEmailUrl = `${this.baseUrl}/api/v1/accounts/auth/confirm-email/`;

  private hasToken(): boolean {
    return !!this.accessToken;
  }

  /**
   * Login via headless wrapper: sends credentials, receives access token in body
   * and refresh token in httpOnly cookie. Stores only access token in memory.
   */
  login(credentials: { email: string; password: string }): Observable<boolean> {
    return this.http.post<HeadlessLoginResponse>(this.loginUrl, credentials, { withCredentials: true }).pipe(
      map(response => {
        const token = response?.token ?? response?.access_token;
        if (response?.message === 'success' && token) {
          this.setAuthInMemory(token, response.data?.user, credentials.email);
          this.handleLoginRedirect();
          return true;
        }
        console.warn('AuthService: Login API fallito:', response?.message);
        this.clearState();
        return false;
      }),
      catchError((error: HttpErrorResponse) => {
        console.error('AuthService: Errore HTTP login:', error);
        this.clearState();
        return of(false);
      })
    );
  }

  /** Legacy: login to old endpoint if needed (e.g. fallback). Prefer login() for headless. */
  loginClassic(credentials: { email: string; password: string }): Observable<boolean> {
    return this.login(credentials);
  }

  /**
   * Signup via headless wrapper.
   * - Con email_verification mandatory ci aspettiamo tipicamente un flow verify_email.pending
   *   senza token: in questo caso ritorna 'pending_verification' e non autentica l'utente.
   * - In configurazioni particolari dove allauth restituisce anche token, ritorna 'authenticated'.
   */
  signup(credentials: { email: string; password: string; [key: string]: any }): Observable<'pending_verification' | 'authenticated'> {
    return this.http.post<HeadlessLoginResponse>(this.signupUrl, credentials, { withCredentials: true }).pipe(
      map(response => {
        // Caso 1: signup autentica subito (token presente nel wrapper)
        const directToken = response?.token ?? response?.access_token ?? response?.meta?.access_token;
        if (response?.message === 'success' && directToken) {
          this.setAuthInMemory(directToken, response.data?.user, credentials.email);
          return 'authenticated';
        }

        // Caso 2: flusso verify_email pending (tipico con mandatory)
        const flows = response.data?.flows as HeadlessFlow[] | undefined;
        if (findPendingVerifyEmailFlow(flows)) {
          return 'pending_verification';
        }

        // Se arriviamo qui senza token e senza verify_email pending, consideriamo comunque pending
        return 'pending_verification';
      }),
      catchError((error: HttpErrorResponse) => {
        const normalized = this.normalizeSignupError(error);
        return throwError(() => normalized);
      })
    );
  }

  /**
   * Conferma email usando la key ricevuta via link di allauth.
   */
  confirmEmail(key: string): Observable<'ok'> {
    return this.http.post<{ status: string; code?: string; detail?: string }>(
      this.confirmEmailUrl,
      { key },
      { withCredentials: true },
    ).pipe(
      map((response): 'ok' => {
        if (response.status === 'ok') {
          return 'ok';
        }
        // Caso raro: status diverso da ok ma 2xx
        throw { code: response.code ?? 'invalid_or_expired', message: response.detail };
      }),
      catchError((error: HttpErrorResponse) => {
        const body = error.error || {};
        throw {
          code: body.code ?? 'invalid_or_expired',
          message: body.detail ?? 'Unable to confirm email.',
        };
      }),
    );
  }

  private normalizeSignupError(error: HttpErrorResponse): {
    fieldErrors: Record<string, string[]>;
    nonFieldErrors: string[];
    raw: any;
  } {
    const fieldErrors: Record<string, string[]> = {};
    const nonFieldErrors: string[] = [];

    const body = error?.error;
    if (body?.errors && Array.isArray(body.errors)) {
      body.errors.forEach((e: any) => {
        const param = e?.param as string | undefined;
        const message = (e?.message as string | undefined) || 'Errore di validazione';
        if (param) {
          if (!fieldErrors[param]) {
            fieldErrors[param] = [];
          }
          fieldErrors[param].push(message);
        } else {
          nonFieldErrors.push(message);
        }
      });
    } else if (body?.detail) {
      nonFieldErrors.push(body.detail);
    }

    return {
      fieldErrors,
      nonFieldErrors,
      raw: error,
    };
  }

  /**
   * Store auth in memory only (no localStorage). Refresh token is in httpOnly cookie.
   */
  private setAuthInMemory(
    accessToken: string,
    userData: Record<string, unknown> | undefined,
    email: string
  ): void {
    this.accessToken = accessToken;
    const profile = this.buildUserProfile(userData, email);
    this.currentUserProfile = profile;
    this.isAuthenticatedSubject.next(true);
    this.currentUserSubject.next(profile);
    this.permissionService.setPermissions(profile.roles);
  }

  private buildUserProfile(userData: Record<string, unknown> | undefined, email: string): UserProfile {
    const id = (userData?.['pk'] ?? userData?.['id']) as string | number | undefined;
    const permission = (userData?.['permission'] as number) ?? 3;
    return {
      id: id ?? email,
      email,
      username: (userData?.['username'] as string) ?? email.split('@')[0],
      permission,
      roles: this.mapPermissionToRoles(permission),
      anagraficaId: (userData?.['anagrafica_id'] as number | string) ?? null,
    };
  }

  private mapPermissionToRoles(permission: number): string[] {
    switch (permission) {
      case 100: return ['superadmin', 'admin', 'user'];
      case 50: return ['admin', 'user'];
      case 10:
      case 5: return ['user'];
      default: return ['user'];
    }
  }

  private handleLoginRedirect(): void {
    const returnUrl = this.activatedRoute.snapshot.queryParams['returnUrl'] || '/dashboard';
    this.router.navigateByUrl(returnUrl);
  }

  /**
   * Clear in-memory auth state (and any leftover localStorage). Used when refresh returns 401.
   * Does not navigate; caller (e.g. interceptor) can redirect to /login.
   */
  clearState(): void {
    this.accessToken = null;
    this.currentUserProfile = null;
    this.isAuthenticatedSubject.next(false);
    this.currentUserSubject.next(null);
    this.permissionService.setPermissions([]);
    try {
      localStorage.removeItem('auth_access_token');
      localStorage.removeItem('auth_refresh_token');
      localStorage.removeItem('auth_user');
    } catch (_) {}
  }

  logout(): void {
    this.clearState();
    this.router.navigate(['/login']);
  }

  private logoutLocally(): void {
    this.clearState();
  }

  getToken(): string | null {
    return this.accessToken;
  }

  getRefreshToken(): string | null {
    return null;
  }

  getCurrentUser(): UserProfile | null {
    return this.currentUserProfile;
  }

  hasRole(roleName: string): boolean {
    const user = this.getCurrentUser();
    return user?.roles?.includes(roleName.toLowerCase()) ?? false;
  }

  getCurrentUserId(): string | number | null {
    return this.getCurrentUser()?.id ?? null;
  }

  /**
   * Refresh access token: POST with withCredentials so the httpOnly cookie is sent.
   * No body; new access token in response, new refresh token in cookie (rotation).
   */
  refreshToken(): Observable<boolean> {
    return this.http.post<RefreshResponse>(this.refreshUrl, {}, { withCredentials: true }).pipe(
      map(response => {
        const token = response?.token ?? response?.access_token;
        if (response?.message === 'success' && token) {
          this.accessToken = token;
          this.isAuthenticatedSubject.next(true);
          return true;
        }
        this.clearState();
        return false;
      }),
      catchError((_error) => {
        this.clearState();
        return of(false);
      })
    );
  }

  getRefreshUrl(): string {
    return this.refreshUrl;
  }
}
