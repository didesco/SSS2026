import { HttpErrorResponse } from '@angular/common/http';

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && typeof error.error?.detail === 'string') {
    return error.error.detail;
  }
  console.error('Banking request failed', error);
  return 'Request failed. Check your connection and sign in again if needed.';
}
