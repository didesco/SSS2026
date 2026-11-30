# Simple Banking Application

This demonstration uses a FastAPI banking API, an Angular frontend, and Keycloak
for authentication. **All authenticated users share all banking data and can
perform all operations**, including viewing audit logs. There is no
customer-level authorization. This is not a production banking system.

## Requirements

- Python 3.10 or later
- Node.js and npm
- Docker with Compose, for the local Keycloak instance

## Run locally

### 1. Start Keycloak

From the repository root, create a local `.env` file and set a password:

```powershell
Copy-Item .env.example .env
notepad .env
```

The `.env` file is ignored by Git. Docker Compose reads it automatically;
variables already set in the terminal take precedence. Start Keycloak with:

```powershell
docker compose up -d
```

Wait for Keycloak at `http://localhost:8080`, then open
`http://localhost:4200` after starting the frontend. The login page offers
registration. The realm is imported only when first created; its data persists
in the `keycloak-data` volume. Changes to the realm JSON do not automatically
update an already-imported realm.
Admin credentials are used when Keycloak first initializes; changing `.env`
later does not change an existing admin account's password.

The local realm enables public registration and uses Keycloak development mode.
It is for local use only. Never expose this configuration publicly.

### 2. Start the backend

From `backend`, create a virtual environment and install dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

The API is at `http://127.0.0.1:8000`; documentation is at
`http://127.0.0.1:8000/docs`. All banking endpoints require a Keycloak bearer
access token with audience `banking-api`. The API validates the signature,
issuer, audience, expiry and token type against Keycloak's public keys.
The SQLite database remains at `backend/bank.db`.

To use a different Keycloak realm, set `KEYCLOAK_ISSUER` to its exact issuer URL
and `KEYCLOAK_AUDIENCE` to its API audience before starting the API. Configure
the frontend's URL, realm, client ID and API URL in
`frontend/src/app/core/auth.ts` and configure the Keycloak client with the
appropriate redirect URIs, web origins, and access-token audience mapper.
Use HTTPS outside localhost.

### 3. Start the frontend

In another terminal, from `frontend`:

```powershell
npm ci
npm start
```

Open `http://localhost:4200`. Login uses the authorization-code flow with PKCE;
tokens are held in memory and refreshed before API requests. Sign out using
the portal button. The API validates access tokens locally; a token already
issued before logout remains usable until it expires.

## Backend deployment via Docker

For local development, the FastAPI CLI command from the `backend` directory is:

```powershell
fastapi dev main.py --host 127.0.0.1 --port 8000
```

For deployment via Docker, use this command inside the container instead, with its working directory set to the directory containing `main.py`:

```text
fastapi run main.py --host 0.0.0.0 --port 8000
```

Install `fastapi[standard]` in the image to provide the FastAPI CLI, along with the backend's other dependencies. Unlike `fastapi dev`, `fastapi run` does not enable development auto-reload. Binding to `0.0.0.0` makes the API reachable outside the container; publish the port with `docker run -p 127.0.0.1:8000:8000 <image-name>` to access it at `http://localhost:8000`.

## Improved UI 

The sidebar links to the dashboard and administration pages; both are available
to every signed-in user. Administration lists banking customers, creates them,
and issues cards. The dashboard displays account and card totals for the
customer whose email matches the signed-in user's **verified** Keycloak email.
Create that banking customer through Administration if it does not exist.

The local realm does not configure an email server, so a Keycloak administrator
must mark the user's email as verified in the Keycloak admin console (Users >
select user > Email verified) for the demo. Sign out and back in to obtain a
token with the updated claim. Missing, unverified, unmatched, or ambiguous
emails are reported instead of showing another customer's balance. Matching
emails is case-insensitive; resolve any pre-existing duplicate customer emails
before using the chart.

On the dashboard, the transfer's source IBAN is filled automatically when the
customer has one account; customers with multiple accounts select one from the
list. Card payments use a dropdown of the customer's cards (shown by their last
four digits); blocked cards cannot be selected. Both features require the same
verified-email match as the balance chart.

The chart is personalized, but it is **not access control**: as with the rest
of this demo, all authenticated users can list and operate on shared banking
data, and the dashboard's audit log shows shared transactions.

## Tests

To run all backend tests, install `httpx` in the backend virtual environment
and run from `backend`:

```powershell
.\.venv\Scripts\python.exe -m pip install httpx
.\.venv\Scripts\python.exe -m unittest discover -v
```

Build the frontend from `frontend` with
`npm run build`. To run the focused frontend authentication tests:

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --include=src/app/core/auth.interceptor.spec.ts
```
