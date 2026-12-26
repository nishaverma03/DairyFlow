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

### Neon monthly allowance exhausted

If Neon shows "Project Dairy Flow is paused after reaching its monthly free plan
limit", the database provider has suspended the project. Changing passwords,
restarting Railway, or redeploying the frontend cannot restore that allowance.
The organization owner must upgrade the affected project for immediate service,
or wait for the next allowance reset shown in Neon. Preserve the existing database
and connection URL; creating an empty replacement will not restore customer data.

Deploy the backend scheduler changes in this repository to Railway. Previous
versions queried every 30/60 seconds, preventing Neon's five-minute idle suspension.
Use `/health` for Railway and uptime checks, not `/db-test`, which queries the
database. After Neon resumes, check `/db-test` once, sign in, and verify saved
customers and attendance. Review project-specific compute usage over the following
day. Daily attendance and deadline-based email work reduce idle usage but cannot
guarantee a busy app stays within its free allowance. Attendance corrections run
on the next daily pass, or on startup.

See [Neon plan limits](https://neon.com/docs/introduction/plans) and
[idle suspension](https://neon.com/docs/introduction/scale-to-zero).

Sign in through the backend /api/session endpoint with the configured admin email and password.
Use the returned JWT in the API documentation Authorize dialog.

- GET/PUT /api/rates/{day} reads or sets the default INR price per litre, effective from that date. The initial default is 60.
- POST /api/customers accepts name, a ten-digit phone number, milk in litres, and an optional rate. An omitted rate uses the current default.
- GET /api/customers lists active customers. GET/PUT/DELETE /api/customers/{id} reads, edits or archives one. Phone numbers remain reserved for archived accounts.
- PUT /api/customers/{id}/attendance/{day} accepts {"status":"Present"} or {"status":"Absent"}. DELETE clears the mark. Use YYYY-MM-DD dates.
- GET /api/customers/{id}/attendance/{year}/{month} returns the marked dates.
- GET /api/reports/{year}/{month} totals delivered litres and estimated INR charges per customer. Each present day uses the quantity and rate saved at first marking. Changing a customer later preserves earlier estimates. Archived customer history remains available.

## Admin login

Run backend/create_login_settings.py locally after installing backend requirements.

It asks for the email and a new password with hidden input, then prints ADMIN_EMAIL, ADMIN_PASSWORD_HASH, and JWT_SECRET.

Add these privately to Railway service Variables and redeploy. Use a new password because previous frontend credentials were public.

The frontend login uses this email and password. JWT sessions expire 60 minutes after login, including across refreshes. Sign out revokes the current session.

Browser storage contains the session token, so use trusted devices.

Changing the password hash or JWT secret invalidates previous sessions.

The former manager-key login and frontend account list have been removed.

## Automatic absence

The backend catches up at startup, then checks daily at 00:05 Asia/Kolkata time. This lets an idle Neon database suspend between checks.

An unmarked date becomes eligible after the date ends plus 24 hours.

For example, December 1 becomes eligible at 00:00 IST on December 3.

Only missing records are inserted. Existing attendance is preserved.

Admins can correct automatic Absent records to Present with actual litres.

A cleared eligible record is queued for the next daily automatic pass.

Existing buyers begin tracking on first deployment of this feature.

New buyers begin on the date they are created. Removed buyers are excluded.

The database remembers progress and catches up after service downtime.

Keep the Railway backend running for timely marking.

## Monthly report email

Configure BREVO_API_KEY, REPORT_SENDER_EMAIL (verified in Brevo), and REPORT_ADMIN_EMAIL privately in Railway.

The running backend sleeps without database polling and wakes at the saved
due time to send the current month's Excel report on the final calendar date at
23:55 Asia/Kolkata time. Rejected sends retry after 15 minutes; database failures
retry after 15 minutes so an outage does not cause constant database polling.

Keep the backend running for timely delivery. If it is down during the window, the persisted scheduler catches up after restart.

The report uses the same saved deliveries and rounded amounts as the website.

Entries added after sending are available in the website's later downloads.

Admin > Reports includes a temporary Send test report button for the selected month. It sends to the configured admin address and has a [TEST] subject.

Test sends have separate identifiers and do not consume the scheduled send.

Brevo acceptance means the request was accepted, not confirmed inbox delivery.

Check the admin inbox, Spam folder, and Brevo transactional logs.

Dispatch records prevent duplicate scheduled sends across restarts and workers.

Explicit provider rejections can retry up to three times during the window.

Timeouts, uncertain responses, or interrupted sends require checking Brevo history before resending.

No automatic retry occurs for uncertain outcomes.

To remove the test button later, remove showEmailTest from AdminReports.

### Admin password recovery

On the sign-in screen, choose **Forgot password?**, then **Send reset link**.

No email entry is needed. A single-use, 15-minute reset link is sent through Brevo to `REPORT_ADMIN_EMAIL`, the same recipient used for monthly Excel reports.

Existing `BREVO_API_KEY` and verified `REPORT_SENDER_EMAIL` settings are reused.

Changing `REPORT_ADMIN_EMAIL` in Railway and deploying updates the recovery mailbox and invalidates links previously sent to the old address. Whoever controls this mailbox can reset the admin password. `ADMIN_EMAIL` remains the login identity. The trusted reset destination is DairyFlow's Cloudflare URL.

Never paste the reset URL or token into support messages.

New passwords require 12-128 characters and matching confirmation.

A successful reset immediately revokes every previous session.

New password hashes are stored in PostgreSQL, so they survive Railway restarts and deployments.

`ADMIN_PASSWORD_HASH` remains the initial credential: changing that Railway variable deliberately overrides the saved password for emergency recovery and invalidates outstanding reset links.

The database must be persistent in production; do not use ephemeral SQLite on Railway.

Recovery requests have a database-backed limit of 30 per 15 minutes per connecting peer, plus an admin mailbox limit of one email per minute and five per hour.

A reverse proxy may share a peer address, so these limits can be shared.

The application does not trust arbitrary forwarded-IP headers.

These limits apply to recovery, not login.

The browser cannot select the recipient and the public response does not reveal it.

The HTTP response does not guarantee delivery; check Brevo's history if mail does not arrive.

Recovery tests (local temporary database, simulated email): from `backend`, install `pip install -r requirements-dev.txt`, then run `python -m unittest discover -s tests -v`.

### Persistent staff ledger and monthly schedule recovery

Staff endpoints require the same valid admin session as expense APIs. New staff,
monthly-salary and payment tables are created during application startup. No existing
staff browser records are deleted. Import is explicit, transactional and repeat-safe
by original record IDs; review existing manually recorded salary expenses first.
Payments and linked Staff Management expenses commit together. Archive profiles to
retain history; archived profiles can be restored. Monthly salary snapshots do not
change when the default salary is edited. Concurrent payment requests cannot exceed
the saved monthly salary. Generic expense edits/deletes reject linked payroll entries.

The monthly scheduler persists its next period. First activation begins with the
current month (no automatic historical batch). It sends at 23:55 IST on the last day,
and catches up after downtime using the same dispatch key. Explicit provider rejection
gets up to three attempts spaced 15 minutes apart. Uncertain delivery is not resent
automatically. Such sends and exhausted failures remain visible for admin review while
future months can continue. Check scheduled status from Admin > Reports. Do not use
app sleeping when timely delivery is required. No real date/time changes are needed
for the scheduler tests; they run with simulated dates and a simulated provider.


### Low-usage database scheduling
Attendance catches up once on backend startup and then runs daily at 00:05 IST,
keeping the existing 24-hour grace period and never overwriting saved attendance.
The monthly email scheduler checks its persisted cursor on startup, then sleeps
until the actual month-end 23:55 IST deadline. It retries failures no sooner than
15 minutes later and retains the existing duplicate-send protection. Normal idle
waiting does not query Neon. PostgreSQL connections close when each request/job
finishes instead of staying in an idle pool.

These are in-process timers: Railway must be running at the deadline. If Railway
is stopped or sleeping, catch-up runs when it starts again. Do not enable Railway
sleeping expecting exact-time mail delivery without an external scheduler.
The Neon monthly allowance must reset (or access be restored) before these jobs
can use the database; this change cannot restore already consumed CU-hours.
