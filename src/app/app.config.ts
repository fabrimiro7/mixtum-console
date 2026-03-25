// src/app/app.config.ts

import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors, HttpInterceptorFn, HttpRequest, HttpEvent, HttpHandler, HttpHandlerFn } from '@angular/common/http'; // Aggiungi HttpHandler, HttpRequest, HttpEvent
import { Observable } from 'rxjs'; // Aggiungi Observable

import { routes } from './app.routes';
import { AuthInterceptor } from './core/interceptors/auth.interceptor';
import { AuthService } from './core/services/auth.service';

const authInterceptorClassWrapper: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> => {
  const handler: HttpHandler = {
    handle: (request: HttpRequest<unknown>): Observable<HttpEvent<unknown>> => {
      return next(request);
    }
  };
  return inject(AuthInterceptor).intercept(req, handler);
};


export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),

    provideHttpClient(
      withInterceptors([authInterceptorClassWrapper]) // Usa il wrapper adattato
    ),

    AuthService,
    AuthInterceptor,

    provideRouter(routes)
  ]
};