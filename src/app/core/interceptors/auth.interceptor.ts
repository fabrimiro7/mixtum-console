import { Injectable, inject } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, BehaviorSubject, throwError } from 'rxjs';
import { catchError, switchMap, filter, take } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environments';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  private authService = inject(AuthService);
  private router = inject(Router);

  private isRefreshing = false;
  private refreshTokenSubject = new BehaviorSubject<string | null>(null);

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const apiBase = environment.production ? environment.apiUrl : environment.localUrl;
    const isApiRequest = request.url.startsWith(apiBase);

    request = request.clone({ withCredentials: isApiRequest });

    const token = this.authService.getToken();
    const isLoginRequest = request.url.includes('auth/login');
    const isRefreshRequest = request.url.includes('auth/refresh');

    if (token && !isRefreshRequest && !isLoginRequest) {
      request = request.clone({
        setHeaders: { Authorization: `Bearer ${token}` }
      });
    }

    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401 && isRefreshRequest) {
          this.authService.clearState();
          this.router.navigate(['/login']);
          return throwError(() => error);
        }
        if ((error.status === 401 || error.status === 403) && !isRefreshRequest) {
          return this.handle401Error(request, next);
        }
        return throwError(() => error);
      })
    );
  }

  private handle401Error(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      return this.authService.refreshToken().pipe(
        switchMap((success) => {
          this.isRefreshing = false;
          if (success) {
            const newToken = this.authService.getToken();
            this.refreshTokenSubject.next(newToken);
            return next.handle(request.clone({
              setHeaders: { Authorization: `Bearer ${newToken!}` },
              withCredentials: true
            }));
          }
          return throwError(() => new Error('Refresh fallito'));
        }),
        catchError((err) => {
          this.isRefreshing = false;
          return throwError(() => err);
        })
      );
    }

    return this.refreshTokenSubject.pipe(
      filter((t): t is string => t !== null),
      take(1),
      switchMap((t) =>
        next.handle(request.clone({
          setHeaders: { Authorization: `Bearer ${t}` },
          withCredentials: true
        }))
      ),
      catchError((err) => throwError(() => err))
    );
  }
}
