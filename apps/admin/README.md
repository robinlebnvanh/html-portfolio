# PRJ008 Admin Console Specification

## Progressive Web App

The Admin Console is installable as a Progressive Web App (PWA). On iPhone,
open the production URL in Safari, use **Share → Add to Home Screen**, and keep
**Open as Web App** enabled. The PWA caches only its static application shell;
authenticated API and payroll data are always fetched from the backend.

The scheduled `keep-api-awake.yml` workflow calls the Render health endpoint
every ten minutes to keep the single free web service below Render's 15-minute
idle threshold. The login flow also performs bounded health retries so a cold
start or temporary 429 response does not cause repeated login submissions.

## Stocks workspace

The Stocks workspace is a private, Bearer-authenticated operational console.
It reads data from the API and has five tabs: Holdings, Watchlist, Journals,
Trades, and Audit.

### Holdings and Trades

- **Trades** are the transaction ledger. `BUY`/`MUA` adds quantity and
  `SELL`/`BAN` reduces it.
- **Holdings** are derived current positions, rebuilt by the API from the
  ordered ledger for each ticker.
- Editing Holding quantity, average cost, entry date, or stop-loss creates an
  immutable `ADJUSTMENT` snapshot instead of overwriting a historical trade.
- Closing a Holding creates a zero-quantity adjustment. The UI confirmation
  must state that trade history is retained.
- API errors for oversell are displayed to the operator; the invalid change is
  not persisted.

Example: an operator corrects FPT from 100 to 90 shares. The console appends
an `ADJUSTMENT` record for 90 shares, while the original BUY transactions stay
in the ledger.

### Filters and summary

The shared Stocks filters support ticker, trade type, and date range. Ticker
filters apply across Holdings, Watchlist, Journals, Trades, and Audit; type and
date filters apply to Trades. The summary shows invested cost, open positions,
open quantity, stop-loss coverage, and total trade records.

Market-price and realized/unrealized P&L are intentionally not calculated in
this view because the API does not yet provide a trusted live market-price
source.

### Audit

The Audit tab reads `GET /api/v1/stocks/audit-logs`. It displays authenticated
Stocks mutations with actor, action, entity, ticker, timestamp, and a
before/after snapshot. The API is the source of audit records; the browser does
not create or modify audit entries.

## Blog workspace

The Blog workspace manages database-backed posts for the public personal site.
Each post supports draft/published status, tags, a cover image URL with alt text,
and inline article images inside `content` using Markdown image syntax.

When Cloudinary env vars are configured on the API service, the Admin Console
can upload local image files directly from the browser:

- **Upload cover** uploads the selected image and fills `cover_image_url`.
- **Upload inline image** uploads the selected image and inserts Markdown at the
  current cursor position in `content`.
- The browser receives only signed upload parameters; `CLOUDINARY_API_SECRET`
  stays on the FastAPI server.

Example inline image:

```md
![Admin overview loading state](https://example.com/admin-overview.png)
```

The post record stores image URLs only. Binary image files live in Cloudinary.

## Cleaning shifts workspace

The `Giờ làm` workspace is available only after Admin Console login. It loads
cleaning shifts from the FastAPI database and supports create, edit, delete,
week/month/all filters, debounced text search, sorting, URL-persisted view
state, 20-record pagination, AUD income summaries, a configurable tax reserve,
and CSV export. The API is authoritative for worked-hours and gross-income
calculations; browser previews are informational only.

## Daily tasks workspace

The `Công việc` workspace is an authenticated daily planner backed by the
shared API database. It includes Today, Upcoming, Overdue, All, and Completed
filters; Table, Kanban, and Calendar views; inline editing; task details;
checklists; owner, project, tags, estimated and actual time; and automatic
completion timestamps.

`+ Thêm cột` creates metadata-driven custom fields. Definitions and values live
in dedicated tables rather than altering the SQL task table at runtime.
Supported types include text, number, date, date-time, checkbox, select,
multi-select, person, currency, and URL.

## People workspace

The `People` workspace stores personal profiles, contact details, organization,
role, relationship, birthday, address, notes, tags, avatar, website, and custom
fields. A person detail view groups every linked entity, currently including
assigned tasks. Clicking a task opens Task details; clicking an assignee in the
Tasks table opens the corresponding People profile.

Task assignees are selected from the existing People directory rather than
entered as free text. The backend maintains a generic relationship index so
future Projects, Meetings, Leads, or other tables can appear as additional
groups in the same People detail view.

## Companies and Projects

`Companies` stores the practical organization profile: legal identity, type,
industry, status, website, contact details, tax/registration identifiers,
country/address, employee count, notes, tags, People memberships, Projects,
and custom fields.

`Projects` stores delivery status, priority, Company, owner, team members,
schedule, completion time, progress, budget/currency, repository, documents,
scope, notes, tags, linked Tasks, and custom fields. Tasks now select an actual
Project record; the legacy project label remains synchronized for compatibility.
Company, Project, People, and Task detail views link to each other directly.
