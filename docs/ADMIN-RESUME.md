# SubAlert — Admin Resume

**Must-know details for the Administrator / Owner.** Keep this document current;
it is the single reference for accounts, database, keys, routines and recovery.
Last updated: **2026-12-30** · Applies to the live production deployment.

---

## 1. Snapshot

| Item | Detail |
|---|---|
| Product | **SubAlert** — streaming subscription manager (Netflix, Disney+, Prime Video) with WhatsApp + email expiry notifications |
| Internal project name | `polymous-subalert` |
| Live app | https://subalert-drab.vercel.app |
| Code repository | `polymous/polymous-image` on GitHub (optional manual rename to `polymous/polymous-subalert` in Repo → Settings) |
| Stack | Next.js 14 on Vercel · Supabase Postgres database · Resend email + Meta WhatsApp (ready, keys pending) |
| Your role | **Owner/Admin** — full control over code, hosting, database and data |

## 2. Ownership map — where everything lives

| Service | Account / project | What you control there |
|---|---|---|
| **GitHub** | `polymous/polymous-image` | Source code, branches, PRs. `main` = production source of truth |
| **Vercel** | Team `padorcine33-7910` → project **`subalert`** | Hosting, deployments, environment variables, cron jobs |
| **Supabase** | Organization **`polymous`** → project **`subalert`** (ref `fbekzhgltiuxrddpfrts`, region us-east-1) | **Your database** — Table Editor gives row-level full control |
| **Resend** (email) | *Not connected yet* | Will send automatic expiry emails (free: 3,000/month) |
| **Meta WhatsApp** (Cloud API) | *Not connected yet* | Will send automatic WhatsApp messages |

Production URL: `https://fbekzhgltiuxrddpfrts.supabase.co` (Supabase REST endpoint).
The database password was generated at project creation and is **not stored in code
or this document** — if ever needed, reset it in Supabase → Project Settings →
Database → Reset database password. The app itself uses API keys, not the password.

## 3. The Admin Center (`/admin` in the app)

Your owner cockpit — sidebar → **Admin**:

- **Database card** — connection status, record counts, **Sync device → database**,
  **Load database → device**, full-backup download.
- **System & automation** — live checklist (database / email / WhatsApp / cron secret),
  who would trigger today, cron schedule.
- **All clients — admin override** — renew or delete any client instantly.
- **Admin session & password** — who is signed in; change the admin password.
- **Danger zone** — delete demo data, clear history, wipe database, wipe device.
  *Export a backup before any wipe.*

Everyday pages: **Overview** (morning digest), **Clients** (CRUD/renew/notify),
**Notifications** (queue, templates EN/Kreyòl, history), **My accounts** (your supplier
accounts), **Settings** (business, prices, plan, import/export).

## 3A. How to access the site as Admin (step by step)

The site is protected: **one owner/admin account** guards the app, the database
API (`/api/store`) and all sending endpoints. There is no public sign-up.

**First time only — create the admin account (30 seconds):**
1. Open **https://subalert-drab.vercel.app/login**
2. You will see “Create your admin account” (shown only until an admin exists).
3. Enter your business name, your admin email, and a **strong unique password
   (10+ characters)** — ideally a passphrase stored in a password manager.
   Only you ever type this password; it is hashed (scrypt) on the server.
4. Submit — you are signed in and land on the dashboard. Every device/browser
   you use later simply signs in with the same email + password.

**Everyday access:** bookmark `/login`; after sign-in your session lasts
30 days on that device (HttpOnly cookie). **Admin** in the sidebar =
database sync, system status, password change, danger zone.

**Recovery (locked out / forgot password):** as database owner, clear the
stored admin record in Supabase → SQL Editor, then redo first-time setup:
```sql
update public.workspaces
set settings = settings - 'adminAuth', updated_at = now();
```
Then open `/login` again and create a new admin password. (This keeps all
clients; it only resets the login.)

## 4. Database map (Supabase → Table Editor)

| Table | Holds | Key fields |
|---|---|---|
| `workspaces` | Your single workspace | `settings` (business, currency, language, automation switches), `templates` (WhatsApp/email messages) as JSON |
| `clients` | Every customer | name, email, phone, country, `service` (netflix/disney/prime), plan/profile, price+currency, start/expiry dates, `notifications` JSON history, `is_demo` flag |
| `accounts` | Accounts **you pay for** | service, label, holder, `renews_on`, your cost, profiles sold |

Rules to know: one workspace per owner in this version; the app auto-creates/finds
it. **Sync is replace-all** (device copy overwrites database tables) — always sync
from your most up-to-date device. Row Level Security is ON; only the server
(`service_role` key) can read/write — browsers never touch the database directly.

## 5. Environment variables inventory (Vercel → subalert → Settings → Env Vars)

Variables are **names only here — values never appear in chat, code or Git.**

| Variable | Purpose | Secret? | Status (2026-12-30) |
|---|---|---|---|
| `SUPABASE_URL` | Database endpoint | No | ✅ Set |
| `SUPABASE_SERVICE_ROLE_KEY` | Server full database access | **Yes — never share** | ✅ Set (sensitive) |
| `CRON_SECRET` | Secures the daily cron endpoint | **Yes** | ✅ Set (sensitive) |
| `SESSION_SECRET` | Signs admin session cookies (server auth) | **Yes** | ✅ Set (sensitive) |
| `RESEND_API_KEY` + `EMAIL_FROM` | Automatic expiry emails | Yes / No | ⏳ Add when ready (resend.com, free) |
| `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_ID` | Automatic WhatsApp sending | **Yes** / No | ⏳ Add when ready (Meta Cloud API) |
| `SUPABASE_WORKSPACE_ID` | Optional workspace pin | No | Optional — unset is fine |

Changing any variable requires a **redeploy** to take effect (Vercel → Deployments →
Redeploy, or push to `main`).

## 6. How notifications & automation work

- **Triggers** (per workspace settings in Notification Center): 3 days before expiry,
  expiry day, +1 day after, +3 days after, plus your morning digest view.
- **Daily cron**: Vercel Cron runs `/api/cron/digest` at **12:00 UTC = 07:00 Port-au-Prince**.
  It reads clients from the database and sends that day's reminders.
- **Channels**: Email via Resend; WhatsApp via Meta Cloud API. Without those keys the
  cron runs in **preview mode** (reports what it would send, sends nothing) — so the
  system is safe to leave on.
- **Manual sending always works**: green WhatsApp button (opens WhatsApp with the
  message pre-filled) and Email button (mail app / Resend) on every client.
- **Templates**: English + Kreyòl, “before expiry” and “expired” variants, tokens
  `{name} {service} {expiry} {price} {daysLeft} {plan} {business}` — edit in
  Notification Center; preview updates live.

## 7. Admin routine

**Every morning (2 min):** Open **Overview** → “Needs attention today” → notify/renew.
**Daily cron** does the same automatically once database sync + channel keys are live.

**Weekly (5 min):** Admin → check System card (all green?) → **Full backup** download →
review Notification Center history for failed sends.

**Monthly:** Supabase dashboard glance (database size, project active — free projects
may pause after inactivity; click Restore if paused) · Vercel deployments healthy ·
rotate any key you ever pasted anywhere.

## 8. Backup & recovery

- **App backup:** Admin → Full backup (JSON: clients, accounts, settings, templates).
  Restore via Settings → Import backup.
- **Database copy:** Admin → Sync (device → database). Load back on any device via
  Admin → Load database → device.
- **Code:** GitHub `main` branch + Vercel deployment history (redeploy any old commit).
- Recommended cadence: backup export **weekly**, keep the last 4 files.

## 9. Security rules (non-negotiable)

1. **Never share** `SUPABASE_SERVICE_ROLE_KEY`, Resend keys, WhatsApp token, or the
   database password — in chat, email, screenshots or code. They live only in
   Vercel env vars (marked sensitive).
2. **Never commit** a `.env` file (`.gitignore` already blocks it).
3. If a key leaks: rotate it immediately (Supabase → API keys / Resend → API keys /
   Meta → revoke token), update the Vercel env var, redeploy.
4. Admin auth is real: scrypt-hashed password in the database (never plain text,
   never sent to the browser), HttpOnly signed session cookies, login-gated
   `/api/store` + email/WhatsApp send APIs, rate-limited login attempts, and
   security headers. Cron stays protected by `CRON_SECRET`.
5. Current limitation: **single-admin** model (one owner account). Before selling
   to other businesses, add per-user accounts + per-workspace RLS in Supabase.
6. Session secret rotation: changing `SESSION_SECRET` on Vercel + redeploy logs
   everyone out (safe default if a session is ever suspected compromised).
5. Demo records are flagged `is_demo` — delete them before real operations
   (Admin → Delete demo data only).

## 10. Danger zone — what each wipe really does

| Action | Deletes | Keeps |
|---|---|---|
| Wipe database (Admin) | All Supabase rows (workspace cascades) | Device copy until you sync/load |
| Wipe this device (Settings) | Browser storage on that device | Database (load it back anytime) |
| Delete demo data only | `is_demo` clients/accounts | All real data |
| Clear notification history | Send log only | Clients & expirations |

## 11. Troubleshooting

| Symptom | Check first |
|---|---|
| Admin shows “Local demo” | Vercel env vars set? Redeployed after setting them? |
| Cron returns 401 | `CRON_SECRET` mismatch — Vercel sends it automatically; manual calls need `?key=` |
| Emails not sending | Resend: domain verified? `EMAIL_FROM` matches? Admin System card |
| WhatsApp auto-send fails | Token expired? Correct Phone ID? Per-client 1-click still works |
| Data differs between phone/laptop | Sync from the newest device (Admin → Sync), then Load on the other |
| **Locked out / forgot admin password** | Recovery in §3A (Supabase SQL Editor) |
| Supabase project paused | Dashboard → Restore project (free-tier inactivity) |
| Deployment failed | Vercel → Deployments → view build logs; `main` must stay green |

## 12. Costs & limits (current)

Vercel Hobby (free, daily cron OK) · Supabase Free (500 MB database) ·
Resend free 3,000 emails/mo when connected · Meta WhatsApp pricing per conversation
when connected. Product plan shown in-app: 7-day trial, then $20/year (payments phase next).

## 13. Glossary

**Workspace** — your one business space in the database. **Trigger** — a reminder
moment (e.g. 3 days before). **Digest** — the daily “who needs attention” list.
**service_role key** — server-only master database key. **wa.me link** — WhatsApp
click-to-chat link with pre-filled message. **Preview mode** — cron reports sends
instead of performing them (no provider keys yet).

## 14. Change log

- **2026-12-30** — SubAlert v1 built & merged (PR #1); Supabase project `subalert`
  created, schema applied, Vercel env connected, Admin center + daily cron live (PR #2).
- **2026-12-30 (later)** — Site secured with real admin authentication (first-time setup at `/login`, §3A); database/send APIs login-gated; security headers on.
- Next phases: Resend + WhatsApp keys → automatic sending · per-user auth/RLS ·
  in-app $20/year payments · auto-sync on every edit.
