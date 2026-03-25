import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, take, switchMap } from 'rxjs/operators';

import { AuthService } from '../services/auth.service';

/**
 * On protected route: if no token in memory (e.g. after reload), try refresh once
 * (cookie is sent with withCredentials). If refresh succeeds, allow; else redirect to login.
 */
export const authGuard: CanActivateFn = (route, state):
  Observable<boolean | UrlTree> => {

  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.getToken()) {
    return of(true);
  }

  return authService.refreshToken().pipe(
    take(1),
    map(success => {
      if (success) {
        return true;
      }
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    })
  );
};
