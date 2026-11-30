import unittest
from decimal import Decimal
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import auth
from main import Base, BankAccount, RechargeableCard, User, app, get_db


class TransferTests(unittest.TestCase):
    def test_transfer_preserves_total_money(self):
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        sessions = sessionmaker(bind=engine)
        with sessions() as db:
            owner = User(full_name="Test User", email="test@example.com")
            db.add(owner)
            db.flush()
            db.add_all([
                BankAccount(user_id=owner.id, iban="SENDER", balance=Decimal("1000.00")),
                BankAccount(user_id=owner.id, iban="RECEIVER", balance=Decimal("125.50")),
                BankAccount(user_id=owner.id, iban="OTHER", balance=Decimal("300.00")),
                RechargeableCard(
                    user_id=owner.id, card_number="4000000000000000", cvv="123",
                    expiry_month=12, expiry_year=2030, balance=Decimal("50.25"),
                ),
            ])
            db.commit()

        def get_test_db():
            with sessions() as db:
                yield db

        def balances():
            with sessions() as db:
                accounts = {account.iban: account.balance for account in db.query(BankAccount).all()}
                card_total = sum((card.balance for card in db.query(RechargeableCard).all()), Decimal("0"))
                return accounts, sum(accounts.values(), Decimal("0")) + card_total

        before_accounts, before_total = balances()
        with patch.dict(app.dependency_overrides, {get_db: get_test_db, auth.require_auth: lambda: {}}):
            with TestClient(app) as client:
                response = client.post("/transfers/iban", json={
                    "sender_iban": "SENDER", "receiver_iban": "RECEIVER", "amount": "123.45",
                })

        self.assertEqual(response.status_code, 200, response.text)
        after_accounts, after_total = balances()
        self.assertEqual(after_total, before_total)
        self.assertEqual(after_accounts["SENDER"], before_accounts["SENDER"] - Decimal("123.45"))
        self.assertEqual(after_accounts["RECEIVER"], before_accounts["RECEIVER"] + Decimal("123.45"))
        self.assertEqual(after_accounts["OTHER"], before_accounts["OTHER"])


if __name__ == "__main__":
    unittest.main()
