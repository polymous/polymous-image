# SubAlert

**Never lose a customer to an expired subscription again.**

A lightweight web app for people who sell streaming subscriptions. Track your
**Netflix**, **Disney+** and **Prime Video** clients in one clean list, and notify
them by **WhatsApp and email** when their subscription is about to end — or has
just expired.

Think of it as a lighter Dealflix: same core job (clients + expiry dates + reminders),
without the heavy extras (invite codes, ambassador program, …).

## Features

- **Client manager** — name, WhatsApp number, email, country, service, delivered
  profile, price (HTG / DOP / USD / EUR), start & expiry dates, notes.
  Search in 1 second; filter by service, status (Active / Expiring soon / Expired)
  and country; sort by expiry, name or price; export to CSV.
- **Expiry countdowns at a glance** — Active (> 3 days), Expiring soon (≤ 3 days),
  Expired (with "expired 2 days ago" labels everywhere).
- **WhatsApp reminders in 1 click** — the message is pre-written with the client's
  name, service, end date and renewal price. Tap → WhatsApp opens → Send.
  Works with zero setup via `wa.me` links.
- **Email expiry notifications** — one tap sends via mail app today; connect a free
  [Resend](https://resend.com) key and emails are sent automatically from the server.
- **Notification center** — today's queue (everyone expired or ending ≤ 3 days),
  bulk send, and an automation panel (3-days-before, expiry-day, +1 day, +3 days,
  morning digest switches).
- **Editable message templates** — WhatsApp + email, "before expiry" and "expired"
  variants, in **English and Kreyòl ayisyen**, with tokens
  `{name} {service} {expiry} {price} {daysLeft} {plan} {business}` and a live preview.
- **Renew in 1 tap** — extends by 30 days (from today if already expired, otherwise
  from the current expiry date).
- **My accounts** — track the Netflix / Disney+ / Prime accounts *you* pay for:
  renewal dates, your cost, profiles sold.
- **Morning digest view** — the dashboard's "Needs attention today" is your daily list.
- **Send history** — every WhatsApp/email/click is logged per client.
- **Admin control center** — database sync/status, integration checklist, all-clients override, danger-zone wipes; database in your own Supabase project (Postgres).
- **Data safety** — backup/restore (JSON), CSV export, demo-data cleanup, full wipe.
- **Mobile-first & installable** — bottom-nav app layout on phones, PWA manifest.

## Quick start (local)

```bash
npm install
npm run dev        # http://localhost:3000
```

Create an account (any email/password works in demo mode) — a few sample clients
are loaded so you can see expired / expiring / active states immediately.
Delete them anytime from **Settings → Delete demo data only**.

## Deploy on Vercel (free)

1. Push this repo to GitHub and import it at [vercel.com/new](https://vercel.com/new)
   (framework auto-detected: Next.js). Or deploy with the Arena/Vercel connector.
2. Done — the app works as-is (1-click WhatsApp via `wa.me`, email via mail app +
   data stored per-browser).

### Make emails send automatically (Resend, free 3,000/month)

1. Create a free account at [resend.com](https://resend.com) and verify a sending
   domain (or use their shared test sender while testing).
2. In Vercel → Project → Settings → Environment Variables, add:
   - `RESEND_API_KEY` = your key (`re_…`)
   - `EMAIL_FROM` = e.g. `SubAlert <alerts@yourdomain.com>`
3. Redeploy. The Notification Center status card flips to **connected**, and
   "Send all by email" delivers real messages via `POST /api/notify/email`.

### Make WhatsApp send automatically (Meta Cloud API)

1. In [Meta for Developers](https://developers.facebook.com), create an app with the
   **WhatsApp** product; register a phone number and copy a permanent token,
   your Phone Number ID.
   (Alternative: Twilio WhatsApp — same flow, swap the fetch in
   `app/api/notify/whatsapp/route.js`.)
2. Add on Vercel: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`
   (optional `WHATSAPP_API_VERSION`, default `v21.0`), redeploy.
3. "Send all on WhatsApp" then messages the whole queue without opening WhatsApp.
   Per-client 1-click `wa.me` keeps working either way — no template approval needed.

> Keys live only on the server (Vercel env vars); the browser only sees booleans
> via `GET /api/notify/status`. See `.env.example`.

## Database & admin control (implemented)

> Owner quick reference: **[docs/ADMIN-RESUME.md](docs/ADMIN-RESUME.md)** — accounts,
> database map, env-var inventory, routines, security rules, recovery & troubleshooting.

SubAlert now has a real database layer backed by **Supabase Postgres**, plus an
**Admin control center** (`/admin`) where you — the workspace owner/admin — have
full control:

- **Database card**: connection status, workspace counts, one-tap
  *Sync this device → database* and *Load database → this device*, full-backup export.
- **System & automation**: live status of every integration (database, Resend email,
  WhatsApp Cloud API, cron secret) and who would be triggered today.
- **All-clients admin override**: renew/delete any client instantly.
- **Danger zone**: delete demo data, clear history, wipe the database, wipe the device.
- The database sync API is `app/api/store` (server-only, service_role key);
  the daily digest is `app/api/cron/digest` (Vercel Cron, 12:00 UTC daily =
  07:00 Port-au-Prince — see `vercel.json`). The cron reads clients/expiry dates
  from Supabase and sends WhatsApp/email reminders automatically for the trigger
  days enabled in Notification Center settings. Without email/WhatsApp keys it
  still runs in preview mode and reports exactly what it would send.

### Security & admin access

The site is **admin-only**: first visit to `/login` creates the owner account
(email + strong password, scrypt-hashed in the database — you set it in your own
browser). Sessions are HttpOnly signed cookies (30 days); the database sync API
and all send endpoints require login; the cron requires `CRON_SECRET`.
Full guide + lockout recovery: [docs/ADMIN-RESUME.md](docs/ADMIN-RESUME.md) §3A.

### Roles: superadmin + sellers (sub-admins)

One **superadmin** (you, the platform owner) plus unlimited seller/owner accounts,
each isolated to their own workspace on the server. Sellers join by single-use,
expiring invite codes you create in **Admin → Platform** (`/signup?invite=XXXX-XXXX`
— they set their own password). You can suspend/reactivate/reset/delete any
account, extend plans, and inspect or fix any workspace; suspended sellers are
blocked at login and skipped by the cron. Details: docs/ADMIN-RESUME.md §3B.

### Connect your database (one-time, ~5 minutes, free)

1. Create a free project at [supabase.com](https://supabase.com) — **you own it**,
   with full control in its Table Editor at any time.
2. Supabase → **SQL Editor** → paste [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   This creates `workspaces`, `clients` and `accounts` with RLS locked down.
3. Supabase → **Project Settings → API**: copy the **Project URL** and **service_role key**.
4. Vercel → `subalert` project → **Settings → Environment Variables** — add
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (and optionally `CRON_SECRET`).
   **Never paste the service_role key in chat or commit it.**
5. Redeploy, open **Admin** in SubAlert, tap **Sync this device → database**.

Until then the app runs in local/demo mode (device storage) with identical features;
the Admin page shows the missing-keys checklist.

### Still to do for true multi-user SaaS (next phase)
- Supabase Auth per user + Row Level Security policies per workspace (today: single-admin demo)
- Background auto-sync on every edit (today: explicit Admin sync buttons)
- In-app payments ($20/year checkout)

## Project structure

```
app/
  page.js                 Landing (dark, services, pricing, FAQ)
  login/ signup/          Auth (demo session, local)
  dashboard/              Overview: stats, needs-attention, digest
  clients/                Client manager (search/filter/CRUD/renew/CSV)
  accounts/               Supplier accounts you pay for
  notify/                 Notification center (queue, templates, history)
  settings/               Business, prices, plan, backup/import/wipe
  api/notify/             email (Resend) · whatsapp (Meta) · status
  api/store/              database sync (Supabase) for Admin
  api/cron/digest/        daily automatic reminder digest
  admin/                  Admin control center (database, system, danger zone)
supabase/schema.sql       Postgres schema (workspaces/clients/accounts)
components/               Shell (nav+guard), ClientForm, NotifyButtons, Icons
lib/
  utils.js                Dates, status, WhatsApp links, templates, CSV
  store.js                Local data layer + demo seed (Supabase-ready shapes)
```

## Notes

- Service names (Netflix, Disney+, Prime Video) are shown as text wordmarks for
  identification only; SubAlert is not affiliated with them.
- Prices are just numbers you set per client — mix HTG/DOP/USD/EUR freely.
- No client data ever leaves the device until you connect an email/WhatsApp
  provider and send a message.
