# PRJ008 API

Minimal FastAPI backend for PRJ008.

## Run locally

From this directory:

```bash
python -m venv .venv
source .venv/bin/activate  # Windows PowerShell: .venv\\Scripts\\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8001
```

## Verify

```bash
curl http://localhost:8001/health
```

Expected response:

```json
{"status":"ok","service":"prj008-api"}
```

Interactive API docs: <http://localhost:8001/docs>

## Production configuration

The API accepts these environment variables:

```text
ADMIN_API_TOKEN       required for write endpoints
STOCK_ANALYSIS_API_TOKEN dedicated read-only token for stock analysis clients
STOCK_ANALYSIS_WRITE_TOKEN dedicated token for stock-analysis review/lesson writes
API_ALLOWED_ORIGINS   comma-separated frontend origins; local defaults are allowed
PORT                  server port; hosting platforms usually provide this
DATABASE_URL          SQLAlchemy database URL; SQLite is the local default
CLOUDINARY_CLOUD_NAME Cloudinary product environment name for image uploads
CLOUDINARY_API_KEY    Cloudinary upload API key
CLOUDINARY_API_SECRET Cloudinary upload API secret, server-side only
CLOUDINARY_UPLOAD_FOLDER Cloudinary Media Library folder, defaults to prj008/blog
```

## PostgreSQL migration foundation

The project has migrated the runtime repositories and seed script from direct
`sqlite3` access to SQLAlchemy 2. SQLite remains the local default; PostgreSQL
will be enabled after migrations, seed/transfer, and representative API checks
pass against PostgreSQL.

Simple explanation:

- SQLAlchemy is the Python-to-database adapter (the translator between Python and the database).
- Psycopg is the PostgreSQL driver (the low-level connector).
- Alembic is the migration tool (the version history for creating/changing tables).
- SQLAlchemy now handles stocks data, blog reads, and the seed script.
- SQLite remains the local/test database; PostgreSQL will become the production database.

Default local database URL:

```text
sqlite:///apps/api/database/prj008.sqlite3
```

PostgreSQL example:

```text
postgresql+psycopg://user:password@localhost:5432/prj008
```

Run the initial migration against a configured database from `apps/api`:

```bash
alembic upgrade head
```

Do not point production `DATABASE_URL` at PostgreSQL until migrations,
seed/transfer, and representative API checks have been verified against the
PostgreSQL database.

The Dockerfile packages the API as a separate backend service. Build from the
repository root, not from `apps/api`, because the image also copies the stocks
fixture used by the seed step:

For Render, its startup command runs `alembic upgrade head` before Uvicorn.
A migration failure stops the release, preventing an API version from starting
against an outdated database schema. Current required revision is
`0015_projects_companies`.

```bash
docker build -f apps/api/Dockerfile -t prj008-api .
docker run --rm -p 8001:8001 \
  -e ADMIN_API_TOKEN="replace-with-a-long-random-token" \
  -e STOCK_ANALYSIS_API_TOKEN="replace-with-a-different-random-token" \
  -e STOCK_ANALYSIS_WRITE_TOKEN="replace-with-another-random-token" \
  -e ADMIN_EMAIL="admin@example.com" \
  -e ADMIN_PASSWORD="replace-with-a-strong-password" \
  -e ADMIN_AUTH_SECRET="replace-with-a-random-signing-secret" \
  -e API_ALLOWED_ORIGINS="https://your-frontend.example" \
  prj008-api
```

For a real deployment, attach persistent storage for
`apps/api/database/prj008.sqlite3`; otherwise a container replacement resets
SQLite data. Never use `allow_origins=["*"]` with authenticated writes.

## Admin authentication

Read endpoints remain public. Admin write endpoints accept either:

- A short-lived Admin Console access token returned by
  `POST /api/v1/auth/login`.
- The legacy `ADMIN_API_TOKEN` Bearer token, kept temporarily for compatibility.

The first admin user is bootstrapped from `ADMIN_EMAIL` and `ADMIN_PASSWORD`
only when the `admin_users` table is empty. `ADMIN_AUTH_SECRET` signs browser
access tokens after login.

PowerShell:

```powershell
$env:ADMIN_API_TOKEN = "replace-with-a-long-random-token"
$env:ADMIN_EMAIL = "admin@example.com"
$env:ADMIN_PASSWORD = "replace-with-a-strong-password"
$env:ADMIN_AUTH_SECRET = "replace-with-a-random-signing-secret"
python -m uvicorn app.main:app --reload --port 8001
```

Command Prompt:

```bat
set ADMIN_API_TOKEN=replace-with-a-long-random-token
set ADMIN_EMAIL=admin@example.com
set ADMIN_PASSWORD=replace-with-a-strong-password
set ADMIN_AUTH_SECRET=replace-with-a-random-signing-secret
python -m uvicorn app.main:app --reload --port 8001
```

Login and send the returned access token with admin requests:

```bash
curl -X POST http://localhost:8001/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"replace-with-a-strong-password"}'
```

Legacy token example:

```bash
curl -X POST http://localhost:8001/api/v1/stocks/holdings \
  -H "Authorization: Bearer replace-with-a-long-random-token" \
  -H "Content-Type: application/json" \
  -d '{"ticker":"ACB","quantity":100,"avg_cost":25000,"entry_date":"2026-08-04","status":"HOLDING","targets":[27000]}'
```

Missing or invalid credentials return `401`. If the server was started
without `ADMIN_API_TOKEN` or `ADMIN_AUTH_SECRET`, an otherwise valid write
request returns `503`.

## Cleaning shift tracker

The Admin Console includes a private Cleaning Shift & Income Tracker backed by
the shared SQL database. All read and write routes require an admin Bearer
token:

```text
GET    /api/v1/admin/shifts
POST   /api/v1/admin/shifts
PATCH  /api/v1/admin/shifts/{shift_id}
DELETE /api/v1/admin/shifts/{shift_id}
GET    /api/v1/admin/weekly-payments
PUT    /api/v1/admin/weekly-payments/{week_start}
DELETE /api/v1/admin/weekly-payments/{week_start}
```

The API calculates worked hours and gross AUD income server-side. A shift whose
end time is earlier than its start time is treated as an overnight shift.

## Personal finance / Money

Migration `0016_money_module` adds the Admin personal finance ledger. It supports
AUD and VND wallets, one-level parent/child categories, manual income/expense /
transfer transactions, per-currency overview totals, and an idempotent endpoint
for turning a recorded cleaning weekly payment into an AUD income transaction:

```text
GET/POST/PATCH /api/v1/admin/money/wallets
GET/POST/DELETE /api/v1/admin/money/categories
GET/POST/PATCH/DELETE /api/v1/admin/money/transactions
GET            /api/v1/admin/money/overview
POST           /api/v1/admin/money/cleaning-payments/{payment_id}/transaction
```

Transactions must use the currency of their wallet. Cross-currency transfers
are intentionally not supported in this first version.
Weekly payments use a Monday `week_start` and store the actual received amount,
payment date, method, and optional note. The frontend compares this receipt with
the current sum of shifts in that week, so later shift changes surface as an
underpayment or overpayment automatically.

## Daily task workspace

The authenticated Admin Console includes a database-backed daily task workspace:

```text
GET/POST      /api/v1/admin/tasks
PATCH/DELETE  /api/v1/admin/tasks/{task_id}
GET/POST      /api/v1/admin/task-fields
PATCH/DELETE  /api/v1/admin/task-fields/{field_id}
POST          /api/v1/admin/tasks/{task_id}/checklist
PATCH/DELETE  /api/v1/admin/tasks/{task_id}/checklist/{item_id}
```

Stable task attributes remain relational columns. Operator-created columns use
field definitions plus JSON values, so adding a column does not run a database
schema migration. Deleting a task or custom field archives it instead of
discarding its record. Moving a task to `done` records `completed_at`; reopening
it clears that timestamp.

## People directory and relationships

People profiles are the source of truth for task assignees. Tasks keep a
foreign key to `people`, while `person_entity_links` provides a generic backlink
index for future entity types such as projects and meetings.

```text
GET/POST      /api/v1/admin/people
GET/PATCH/DELETE /api/v1/admin/people/{person_id}
GET/POST      /api/v1/admin/people-fields
DELETE        /api/v1/admin/people-fields/{field_id}
POST          /api/v1/admin/people/{person_id}/links
```

The person detail response groups related records by `entity_type`. Task
assignment automatically maintains the `task` / `assignee` relation, so related
tasks appear in the person's profile without duplicate browser-owned data.

## Company and project relationship hubs

The admin API exposes CRUD endpoints for `/api/v1/admin/companies` and
`/api/v1/admin/projects`, plus metadata-driven `/company-fields` and
`/project-fields`. Company↔People and Project↔People memberships are many-to-many
relations with roles. Projects belong to an optional Company, and Tasks reference
Projects using `project_id`. The generic People relationship index is synchronized
by the repository so People profiles resolve Company and Project backlinks.

Stock analysis clients should use a separate `STOCK_ANALYSIS_API_TOKEN` with
`GET /api/v1/stocks/analysis-context`. The read token is accepted only by
private stock read endpoints and cannot authorize writes. Existing admin
tokens remain valid for those reads for backward compatibility.

For the analyzer learning loop, use a separate `STOCK_ANALYSIS_WRITE_TOKEN`.
It can create idempotent rows through:

```text
POST /api/v1/stocks/analysis-reviews
POST /api/v1/stocks/analysis-lessons
```

The read token can also fetch stored learning data with:

```text
GET /api/v1/stocks/analysis-history?ticker=VIC
GET /api/v1/stocks/analysis-context?ticker=VIC
```

Do not reuse the read token for writes. Admin tokens are still accepted for
manual recovery, but automated analyzer writes should use the dedicated write
token.

Run the authentication unit checks from the `apps/api` directory:

```bash
python -m unittest discover -s tests -p 'test_*.py'
```

## L3-03 design artifacts

- `docs/API-CONTRACT.md` — first read-only response shapes.
- `database/schema.sql` — SQLite schema draft.
- `scripts/seed_database.py` — rebuild the local database from the stocks fixture.

Seed the local database from the `apps/api` directory:

```bash
python -m scripts.seed_database
```

The API then reads from `database/prj008.sqlite3` through the SQLAlchemy
repositories in `app/stocks_repository.py` and `app/blog_repository.py`.
