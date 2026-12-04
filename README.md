# DairyFlow

## Project layout

- frontend/src/App.jsx manages application state, login, and navigation.
- frontend/src/pages contains the dashboard, administration, customer, and settings screens.
- frontend/src/components/layout holds the shared navbar and footer.
- frontend/src/auth contains frontend authentication code.
- frontend/src/data contains sample records and defaults.
- backend/app/main.py creates the FastAPI application and configures CORS.
- backend/app/api/routes.py defines the endpoints.
- backend/app/database.py connects to PostgreSQL when a database operation is requested.

## Run on Windows

Open two PowerShell windows in the project root.

**Frontend**

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

**Backend**

On a fresh checkout, create a virtual environment with `python -m venv .venv` inside the backend directory first.

```powershell
cd backend
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Open http://127.0.0.1:8000/docs for the API. Visit /db-test to check the configured database.

## Management API

With DATABASE_URL empty or unset, the backend creates backend/dairyflow.sqlite3.
For Neon, set DATABASE_URL and restart. Each database has its own data.
The API creates its tables on startup. Use one application worker for initial setup.

Set DAIRYFLOW_MANAGER_KEY in backend/.env to a strong random key (see .env.example).
Open http://127.0.0.1:8000/docs, click **Authorize**, and enter the key.
Keep this key on the manager's machine. The browser demo has its own local data.

- GET/PUT /api/rates/{day} reads or sets the default INR price per litre, effective from that date. The initial default is 60.
- POST /api/customers accepts name, a ten-digit phone number, milk in litres, and an optional rate. An omitted rate uses the current default.
- GET /api/customers lists active customers. GET/PUT/DELETE /api/customers/{id} reads, edits or archives one. Phone numbers remain reserved for archived accounts.
- PUT /api/customers/{id}/attendance/{day} accepts {"status":"Present"} or {"status":"Absent"}. DELETE clears the mark. Use YYYY-MM-DD dates.
- GET /api/customers/{id}/attendance/{year}/{month} returns the marked dates.
- GET /api/reports/{year}/{month} totals delivered litres and estimated INR charges per customer. Each present day uses the quantity and rate saved at first marking. Changing a customer later preserves earlier estimates. Archived customer history remains available.

## Admin login

Run backend/create_login_settings.py locally after installing backend requirements.
It asks for the email and a new password with hidden input, then prints ADMIN_EMAIL,
ADMIN_PASSWORD_HASH, and JWT_SECRET. Add these privately to Railway service Variables
and redeploy. Use a new password because previous frontend credentials were public.
The frontend login uses this email and password. JWT sessions expire 60 minutes
after login, including across refreshes. Sign out revokes the current session.
Browser storage contains the session token, so use trusted devices.
Changing the password hash or JWT secret invalidates previous sessions.
The former manager-key login and frontend account list have been removed.


### Admin password recovery

On the sign-in screen, choose **Forgot password?**, then **Send reset link**.
No email entry is needed. A single-use, 15-minute reset link is sent through Brevo
to `REPORT_ADMIN_EMAIL`, the same recipient used for monthly Excel reports.
Existing `BREVO_API_KEY` and verified `REPORT_SENDER_EMAIL` settings are reused.
Changing `REPORT_ADMIN_EMAIL` in Railway and deploying updates the recovery mailbox
and invalidates links previously sent to the old address. Whoever controls this
mailbox can reset the admin password. `ADMIN_EMAIL` remains the login identity. The trusted reset destination is DairyFlow's Cloudflare URL.
Never paste the reset URL or token into support messages.

New passwords require 12-128 characters and matching confirmation. A successful
reset immediately revokes every previous session. New password hashes are stored
in PostgreSQL, so they survive Railway restarts and deployments. `ADMIN_PASSWORD_HASH`
remains the initial credential: changing that Railway variable deliberately overrides
the saved password for emergency recovery and invalidates outstanding reset links.
The database must be persistent in production; do not use ephemeral SQLite on Railway.

Recovery requests have a database-backed limit of 30 per 15 minutes per connecting
peer, plus an admin mailbox limit of one email per minute and five per hour. A reverse
proxy may share a peer address, so these limits can be shared. The application does
not trust arbitrary forwarded-IP headers. These limits apply to recovery, not login.
The browser cannot select the recipient and the public response does not reveal it. The HTTP response
does not guarantee delivery; check Brevo's history if mail does not arrive.

Recovery tests (local temporary database, simulated email): from `backend`, install
`pip install -r requirements-dev.txt`, then run `python -m unittest discover -s tests -v`.
