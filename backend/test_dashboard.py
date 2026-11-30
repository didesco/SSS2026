import unittest
from decimal import Decimal
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import auth
from main import Base, BankAccount, RechargeableCard, User, app, get_db


class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool,
        )
        self.addCleanup(self.engine.dispose)
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(bind=self.engine)
        with self.sessions() as db:
            alice = User(full_name="Alice", email="alice@example.com")
            bob = User(full_name="Bob", email="bob@example.com")
            db.add_all([alice, bob])
            db.flush()
            db.add_all([
                BankAccount(user_id=alice.id, iban="ALICE1", balance=Decimal("100.25")),
                BankAccount(user_id=alice.id, iban="ALICE2", balance=Decimal("30.50")),
                BankAccount(user_id=bob.id, iban="BOB", balance=Decimal("999.00")),
                RechargeableCard(user_id=alice.id, card_number="4000000000000001", cvv="123",
                                 expiry_month=12, expiry_year=2030, balance=Decimal("50.75")),
                RechargeableCard(user_id=bob.id, card_number="4000000000000002", cvv="456",
                                 expiry_month=12, expiry_year=2030, balance=Decimal("999.00")),
            ])
            db.commit()
        self.claims = {"email": "Alice@example.com", "email_verified": True}

        def get_test_db():
            with self.sessions() as db:
                yield db

        self.overrides = patch.dict(app.dependency_overrides, {
            get_db: get_test_db, auth.require_auth: lambda: self.claims,
        })
        self.overrides.start()
        self.addCleanup(self.overrides.stop)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_user_listing_and_personal_balances(self):
        response = self.client.get("/users/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [
            {"id": 1, "full_name": "Alice", "email": "alice@example.com", "ibans": ["ALICE1", "ALICE2"]},
            {"id": 2, "full_name": "Bob", "email": "bob@example.com", "ibans": ["BOB"]},
        ])
        response = self.client.get("/balances/me")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"cash": "130.75", "cards": "50.75"})

    def test_profile_only_returns_own_accounts_and_masked_cards(self):
        response = self.client.get("/users/me")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "ibans": ["ALICE1", "ALICE2"],
            "cards": [{"id": 1, "last_four": "0001", "is_active": "ACTIVE"}],
        })

    def test_payment_by_id_requires_an_owned_card(self):
        payload = {
            "cvv": "123", "expiry_month": 12, "expiry_year": 2030,
            "merchant_name": "Shop", "amount": "5.00",
        }
        response = self.client.post("/cards/2/pay", json=payload)
        self.assertEqual(response.status_code, 404)
        response = self.client.post("/cards/1/pay", json=payload)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.get("/balances/me").json(), {"cash": "130.75", "cards": "45.75"})
        self.claims = {"email": "alice@example.com", "email_verified": False}
        self.assertEqual(self.client.post("/cards/1/pay", json=payload).status_code, 403)

    def test_unverified_missing_and_ambiguous_email_are_rejected(self):
        for claims, expected in [
            ({"email": "alice@example.com", "email_verified": False}, 403),
            ({"email_verified": True}, 403),
            ({"email": "nobody@example.com", "email_verified": True}, 404),
        ]:
            with self.subTest(claims=claims):
                self.claims = claims
                self.assertEqual(self.client.get("/balances/me").status_code, expected)
                self.assertEqual(self.client.get("/users/me").status_code, expected)
        with self.sessions() as db:
            db.add(User(full_name="Duplicate", email="ALICE@example.com"))
            db.commit()
        self.claims = {"email": "alice@example.com", "email_verified": True}
        self.assertEqual(self.client.get("/balances/me").status_code, 409)

    def test_duplicate_email_cannot_be_created_with_different_case(self):
        response = self.client.post("/users/", json={"full_name": "Duplicate", "email": "ALICE@example.com"})
        self.assertEqual(response.status_code, 400)

    def test_balances_update_after_operations(self):
        response = self.client.post("/transfers/iban", json={
            "sender_iban": "ALICE1", "receiver_iban": "BOB", "amount": "10.00",
        })
        self.assertEqual(response.status_code, 200, response.text)
        response = self.client.post("/cards/recharge", json={
            "source_iban": "ALICE1", "card_number": "4000000000000001", "amount": "20.00",
        })
        self.assertEqual(response.status_code, 200, response.text)
        response = self.client.post("/cards/pay", json={
            "card_number": "4000000000000001", "cvv": "123", "expiry_month": 12,
            "expiry_year": 2030, "merchant_name": "Shop", "amount": "5.00",
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.client.get("/balances/me").json(), {"cash": "100.75", "cards": "65.75"})


if __name__ == "__main__":
    unittest.main()
