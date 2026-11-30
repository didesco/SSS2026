import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap, throwError } from 'rxjs';
import { apiUrl, keycloak } from './auth';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const target = new URL(request.url, window.location.origin);
  if (target.origin !== new URL(apiUrl).origin) {
    return next(request);
  }

  return from(keycloak.updateToken(30)).pipe(
    switchMap(() => {
      if (!keycloak.token) {
        return throwError(() => new Error('No Keycloak access token available'));
      }
      return next(request.clone({ setHeaders: { Authorization: `Bearer ${keycloak.token}` } }));
    }),
  );
};
