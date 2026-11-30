import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BankingUser } from './core/models/bank.models';
import { BankService } from './core/services/bank.services';
import { errorMessage } from './core/error-message';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './admin.html',
})
export class AdminComponent implements OnInit {
  private fb = inject(FormBuilder);
  private bank = inject(BankService);
  users: BankingUser[] = [];
  usersLoading = true;
  usersError = '';
  feedback = '';
  feedbackError = false;
  userForm = this.fb.nonNullable.group({
    full_name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
  });
  cardForm = this.fb.group({ user_id: ['', Validators.required] });

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.usersLoading = true;
    this.usersError = '';
    this.bank.getUsers().subscribe({
      next: (users) => { this.users = users; this.usersLoading = false; },
      error: (error: unknown) => { this.usersError = errorMessage(error); this.usersLoading = false; },
    });
  }

  createUser() {
    if (this.userForm.invalid) return;
    const { full_name, email } = this.userForm.getRawValue();
    this.bank.createUser({ full_name, email }).subscribe({
      next: (user) => {
        this.feedbackError = false;
        this.feedback = `Customer created. IBAN: ${user.iban}`;
        this.userForm.reset();
        this.loadUsers();
      },
      error: (error: unknown) => { this.feedbackError = true; this.feedback = errorMessage(error); },
    });
  }

  issueCard() {
    if (this.cardForm.invalid) return;
    this.bank.issueCard({ user_id: Number(this.cardForm.value.user_id) }).subscribe({
      next: (card) => {
        this.feedbackError = false;
        this.feedback = `Card issued: ${card.card_number}`;
        this.cardForm.reset();
      },
      error: (error: unknown) => { this.feedbackError = true; this.feedback = errorMessage(error); },
    });
  }
}
