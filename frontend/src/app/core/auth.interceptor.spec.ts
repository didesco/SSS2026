import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { fakeAsync, flushMicrotasks, TestBed } from '@angular/core/testing';
import { apiUrl, keycloak } from './auth';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let requests: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    requests.verify();
    keycloak.token = undefined;
  });

  it('refreshes and attaches the access token to API requests', fakeAsync(() => {
    keycloak.token = 'fresh-token';
    const refresh = spyOn(keycloak, 'updateToken').and.returnValue(Promise.resolve(true));
    http.get(`${apiUrl}/transactions/audit`).subscribe();
    flushMicrotasks();
    expect(refresh).toHaveBeenCalledWith(30);
    const request = requests.expectOne(`${apiUrl}/transactions/audit`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer fresh-token');
    request.flush([]);
  }));

  it('does not send tokens to other origins', () => {
    const refresh = spyOn(keycloak, 'updateToken');
    http.get('https://example.com/data').subscribe();
    const request = requests.expectOne('https://example.com/data');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    expect(refresh).not.toHaveBeenCalled();
    request.flush({});
  });

  it('does not send an API request when refresh fails', fakeAsync(() => {
    spyOn(keycloak, 'updateToken').and.returnValue(Promise.reject(new Error('expired')));
    let failed = false;
    http.get(`${apiUrl}/transactions/audit`).subscribe({ error: () => failed = true });
    flushMicrotasks();
    expect(failed).toBeTrue();
    requests.expectNone(`${apiUrl}/transactions/audit`);
  }));
});
