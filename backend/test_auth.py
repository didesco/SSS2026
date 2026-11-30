import time
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from jwt.exceptions import PyJWKClientConnectionError

import auth
from main import app, get_db


class AuthenticationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.client = TestClient(app)
        db = MagicMock()
        db.query.return_value.order_by.return_value.limit.return_value.all.return_value = []
        app.dependency_overrides[get_db] = lambda: db

    @classmethod
    def tearDownClass(cls):
        app.dependency_overrides.clear()
        cls.client.close()

    def token(self, **overrides):
        now = int(time.time())
        claims = {
            "sub": "test-user",
            "iss": auth.issuer,
            "aud": auth.audience,
            "iat": now,
            "exp": now + 60,
            "typ": "Bearer",
        }
        claims.update(overrides)
        return jwt.encode(claims, self.private_key, algorithm="RS256")

    def request(self, token):
        return self.client.get("/transactions/audit", headers={"Authorization": f"Bearer {token}"})

    def test_all_banking_endpoints_require_authentication(self):
        for method, path in [
            ("POST", "/users/"),
            ("GET", "/users/"),
            ("GET", "/users/me"),
            ("GET", "/balances/me"),
            ("GET", "/accounts/example"),
            ("POST", "/transfers/iban"),
            ("POST", "/cards/issue"),
            ("POST", "/cards/recharge"),
            ("POST", "/cards/pay"),
            ("POST", "/cards/1/pay"),
            ("GET", "/transactions/audit"),
        ]:
            with self.subTest(path=path):
                response = self.client.request(method, path)
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.headers["www-authenticate"], "Bearer")

    def test_valid_access_token_and_invalid_claims(self):
        key = SimpleNamespace(key=self.private_key.public_key())
        with patch.object(auth.jwks, "get_signing_key_from_jwt", return_value=key):
            self.assertEqual(self.request(self.token()).status_code, 200)
            for overrides in [
                {"aud": "other-api"},
                {"iss": "http://other-realm"},
                {"exp": int(time.time()) - 1},
                {"typ": "ID"},
                {"sub": ""},
            ]:
                with self.subTest(overrides=overrides):
                    self.assertEqual(self.request(self.token(**overrides)).status_code, 401)
            other_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
            forged = jwt.encode(
                {"sub": "test", "iss": auth.issuer, "aud": auth.audience,
                 "iat": int(time.time()), "exp": int(time.time()) + 60, "typ": "Bearer"},
                other_key,
                algorithm="RS256",
            )
            self.assertEqual(self.request(forged).status_code, 401)

    def test_keycloak_outage_is_not_reported_as_invalid_credentials(self):
        with patch.object(
            auth.jwks, "get_signing_key_from_jwt",
            side_effect=PyJWKClientConnectionError("unavailable"),
        ):
            self.assertEqual(self.request(self.token()).status_code, 503)


if __name__ == "__main__":
    unittest.main()
