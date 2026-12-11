import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { NotificationService } from '../services/notification.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const notify = inject(NotificationService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let message = 'An unexpected error occurred';
      let duration = 5000;

      const validationErrors = Array.isArray(error.error?.errors)
        ? error.error.errors
            .map((e: any) => (typeof e === 'string' ? e : e?.message || JSON.stringify(e)))
            .filter(Boolean)
        : [];

      if (validationErrors.length > 0) {
        const header = typeof error.error?.message === 'string' ? error.error.message : 'Validation failed';
        message = `${header}:\n• ${validationErrors.join('\n• ')}`;
        duration = 8000;
      } else if (error.error?.message) {
        if (Array.isArray(error.error.message)) {
          message = error.error.message.join('\n• ');
          duration = 8000;
        } else {
          message = error.error.message;
        }
      } else if (error.status === 0) {
        message = 'Unable to connect to the backend server. Please check your network connection.';
      } else if (error.status === 403) {
        message = 'Access Denied: You do not have permission to perform this action.';
      } else if (error.status === 404) {
        message = 'The requested resource was not found.';
      } else if (error.status === 409) {
        message = error.error?.message || 'Data conflict or constraint violation occurred.';
      }

      // Avoid showing notification on 401 token refresh check
      if (error.status !== 401) {
        notify.error(message, duration);
      }

      return throwError(() => error);
    }),
  );
};
