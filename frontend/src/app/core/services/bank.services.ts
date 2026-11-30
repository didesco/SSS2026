import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { apiUrl } from '../auth';
import { 
  UserCreate, UserResponse, IBANTransfer, CardCreate, 
  CardResponse, CardRecharge, CardPayment, OwnCardPayment, TransactionLog, BankingUser,
  BalanceSummary, CustomerProfile
} from '../models/bank.models';

@Injectable({
  providedIn: 'root'
})
export class BankService {
  private apiUrl = apiUrl;

  constructor(private http: HttpClient) {}

  createUser(user: UserCreate): Observable<UserResponse> {
    return this.http.post<UserResponse>(`${this.apiUrl}/users/`, user);
  }

  getUsers(): Observable<BankingUser[]> {
    return this.http.get<BankingUser[]>(`${this.apiUrl}/users/`);
  }

  getMyBalances(): Observable<BalanceSummary> {
    return this.http.get<BalanceSummary>(`${this.apiUrl}/balances/me`);
  }

  getMyProfile(): Observable<CustomerProfile> {
    return this.http.get<CustomerProfile>(`${this.apiUrl}/users/me`);
  }

  transferIban(transfer: IBANTransfer): Observable<any> {
    return this.http.post(`${this.apiUrl}/transfers/iban`, transfer);
  }

  issueCard(card: CardCreate): Observable<CardResponse> {
    return this.http.post<CardResponse>(`${this.apiUrl}/cards/issue`, card);
  }

  rechargeCard(recharge: CardRecharge): Observable<any> {
    return this.http.post(`${this.apiUrl}/cards/recharge`, recharge);
  }

  payWithCard(payment: CardPayment): Observable<any> {
    return this.http.post(`${this.apiUrl}/cards/pay`, payment);
  }

  payWithOwnCard(cardId: number, payment: OwnCardPayment): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/cards/${cardId}/pay`, payment);
  }

  getLogs(): Observable<TransactionLog[]> {
    return this.http.get<TransactionLog[]>(`${this.apiUrl}/transactions/audit`);
  }
}