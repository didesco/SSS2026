import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { routes } from './app.routes';
import { BankService } from './core/services/bank.services';
import { DashboardComponent } from './dashboard';
import { AdminComponent } from './admin';

describe('Banking routes', () => {
  let bank: jasmine.SpyObj<BankService>;

  beforeEach(() => {
    bank = jasmine.createSpyObj('BankService', [
      'getMyBalances', 'getMyProfile', 'getLogs', 'getUsers', 'createUser', 'issueCard',
      'transferIban', 'rechargeCard', 'payWithOwnCard',
    ]);
    bank.getMyBalances.and.returnValue(of({ cash: '150.00', cards: '50.00' }));
    bank.getMyProfile.and.returnValue(of({
      ibans: ['ALICE'], cards: [{ id: 1, last_four: '1234', is_active: 'ACTIVE' }],
    }));
    bank.getLogs.and.returnValue(of([]));
    bank.getUsers.and.returnValue(of([
      { id: 1, full_name: 'Alice', email: 'alice@example.com', ibans: ['ALICE'] },
    ]));
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), { provide: BankService, useValue: bank }],
    });
  });

  it('shows personal balances on the dashboard and refreshes after a transfer', async () => {
    const harness = await RouterTestingHarness.create();
    const dashboard = await harness.navigateByUrl('/dashboard', DashboardComponent);
    expect(dashboard.cashPercentage).toBe(75);
    expect(harness.routeNativeElement?.textContent).toContain('150.00');
    expect(harness.routeNativeElement?.textContent).toContain('50.00');
    expect(harness.routeNativeElement?.querySelector('[role="img"]')?.getAttribute('aria-label'))
      .toContain('cash 150.00, cards 50.00');
    const sender = harness.routeNativeElement?.querySelector<HTMLInputElement>('input[formControlName="sender_iban"]');
    expect(sender?.readOnly).toBeTrue();
    expect(sender?.value).toBe('ALICE');

    bank.transferIban.and.returnValue(of({}));
    dashboard.transferForm.setValue({
      sender_iban: 'ALICE', receiver_iban: 'BOB', amount: 10, description: 'Transfer',
    });
    dashboard.transferIban();
    expect(bank.transferIban).toHaveBeenCalledWith({
      sender_iban: 'ALICE', receiver_iban: 'BOB', amount: 10, description: 'Transfer',
    });
    expect(dashboard.transferForm.controls.sender_iban.value).toBe('ALICE');
    expect(bank.getMyBalances).toHaveBeenCalledTimes(2);
    expect(bank.getLogs).toHaveBeenCalledTimes(2);
  });

  it('allows selecting one of multiple accounts and pays with an owned card', async () => {
    bank.getMyProfile.and.returnValue(of({
      ibans: ['ALICE', 'ALICE2'],
      cards: [
        { id: 1, last_four: '1234', is_active: 'ACTIVE' },
        { id: 2, last_four: '5678', is_active: 'BLOCKED' },
      ],
    }));
    bank.payWithOwnCard.and.returnValue(of({}));
    const harness = await RouterTestingHarness.create();
    const dashboard = await harness.navigateByUrl('/dashboard', DashboardComponent);
    const sender = harness.routeNativeElement?.querySelector<HTMLSelectElement>('select[formControlName="sender_iban"]');
    expect(sender?.options.length).toBe(3);
    expect(dashboard.transferForm.controls.sender_iban.value).toBe('');
    const cards = harness.routeNativeElement?.querySelector<HTMLSelectElement>('select[formControlName="card_id"]');
    expect(cards?.options[1].textContent).toContain('1234');
    expect(cards?.options[2].disabled).toBeTrue();
    dashboard.paymentForm.setValue({
      card_id: '1', cvv: '123', expiry_month: 12, expiry_year: 2030, merchant_name: 'Shop', amount: 10,
    });
    dashboard.makePayment();
    expect(bank.payWithOwnCard).toHaveBeenCalledWith(1, {
      cvv: '123', expiry_month: 12, expiry_year: 2030, merchant_name: 'Shop', amount: 10,
    });
  });

  it('clears stale choices and prevents submitting when profile loading fails', async () => {
    const harness = await RouterTestingHarness.create();
    const dashboard = await harness.navigateByUrl('/dashboard', DashboardComponent);
    dashboard.paymentForm.controls.card_id.setValue('1');
    bank.getMyProfile.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 403, error: { detail: 'Verify your email' },
    })));
    dashboard.refresh();
    harness.detectChanges();
    expect(dashboard.transferForm.controls.sender_iban.value).toBe('');
    expect(dashboard.paymentForm.controls.card_id.value).toBe('');
    expect(harness.routeNativeElement?.textContent).toContain('Verify your email');
  });

  it('requires an account and card when no choices are available', async () => {
    bank.getMyProfile.and.returnValue(of({ ibans: [], cards: [] }));
    const harness = await RouterTestingHarness.create();
    const dashboard = await harness.navigateByUrl('/dashboard', DashboardComponent);
    expect(dashboard.transferForm.invalid).toBeTrue();
    expect(dashboard.paymentForm.invalid).toBeTrue();
    expect(harness.routeNativeElement?.textContent).toContain('No account available');
    expect(harness.routeNativeElement?.textContent).toContain('No cards available');
  });

  it('shows an explicit message when balances cannot be loaded', async () => {
    bank.getMyBalances.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 403, error: { detail: 'A verified Keycloak email is required to view balances' },
    })));
    const harness = await RouterTestingHarness.create();
    const dashboard = await harness.navigateByUrl('/dashboard', DashboardComponent);
    harness.detectChanges();
    expect(dashboard.balances).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain('A verified Keycloak email is required');
  });

  it('renders an empty chart for zero balances', async () => {
    bank.getMyBalances.and.returnValue(of({ cash: '0.00', cards: '0.00' }));
    const harness = await RouterTestingHarness.create();
    const dashboard = await harness.navigateByUrl('/dashboard', DashboardComponent);
    expect(dashboard.cashPercentage).toBe(0);
    expect(harness.routeNativeElement?.querySelector('.empty-chart')).not.toBeNull();
  });

  it('shows customers and issues cards on the admin route', async () => {
    const harness = await RouterTestingHarness.create();
    const admin = await harness.navigateByUrl('/admin', AdminComponent);
    expect(harness.routeNativeElement?.textContent).toContain('alice@example.com');
    bank.issueCard.and.returnValue(of({
      id: 2, card_number: '4000000000000000', expiry_month: 12,
      expiry_year: 2030, balance: 0, is_active: 'ACTIVE',
    }));
    admin.cardForm.setValue({ user_id: '1' });
    admin.issueCard();
    expect(bank.issueCard).toHaveBeenCalledWith({ user_id: 1 });
    expect(admin.feedback).toContain('Card issued');
  });

  it('refreshes the customer list after creating a customer', async () => {
    bank.createUser.and.returnValue(of({ user_id: 2, name: 'Bob', iban: 'BOB' }));
    const harness = await RouterTestingHarness.create();
    const admin = await harness.navigateByUrl('/admin', AdminComponent);
    admin.userForm.setValue({ full_name: 'Bob', email: 'bob@example.com' });
    admin.createUser();
    expect(bank.createUser).toHaveBeenCalledWith({ full_name: 'Bob', email: 'bob@example.com' });
    expect(bank.getUsers).toHaveBeenCalledTimes(2);
    expect(admin.feedback).toContain('BOB');
  });
});
