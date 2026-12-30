// ── Daily digest cron ──────────────────────────────────────────────────
// Vercel Cron hits GET /api/cron/digest daily at 12:00 UTC (07:00 in
// Haiti — see vercel.json). It reads clients from Supabase, finds those
// hitting a reminder trigger today (3 days before expiry, expiry day,
// +1 day, +3 days — per workspace `settings.auto`), and sends the
// WhatsApp/email messages automatically when those providers are
// connected. Without provider keys it returns a preview/summary only.
//
// Auth: set CRON_SECRET on Vercel; Vercel cron then sends it automatically
// as `Authorization: Bearer <secret>`. Manual runs can pass ?key=<secret>.

import { supabaseConfigured, getClientsDueForDigest } from "@/lib/server/supabase";
import { sendEmail, sendWhatsApp, emailConfigured, whatsappConfigured } from "@/lib/server/notify";
import { daysLeft, pickTemplates, toISODate, addDaysISO } from "@/lib/utils";

export const maxDuration = 60;

const DEFAULT_AUTO = { before3: true, onExpiry: true, after1: true, after3: false, digest: true };

function triggerFor(client, settings) {
  const d = daysLeft(client.expiryDate);
  const auto = { ...DEFAULT_AUTO, ...(settings?.auto || {}) };
  if (d === 3 && auto.before3) return "before3";
  if (d === 0 && auto.onExpiry) return "onExpiry";
  if (d === -1 && auto.after1) return "after1";
  if (d === -3 && auto.after3) return "after3";
  return null;
}

async function handler(req) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization") || "";
    const key = new URL(req.url).searchParams.get("key") || "";
    if (auth !== `Bearer ${secret}` && key !== secret) {
      return Response.json({ ok: false, mode: "unauthorized", message: "Missing or invalid CRON_SECRET." }, { status: 401 });
    }
  }

  if (!supabaseConfigured()) {
    return Response.json({
      ok: true, mode: "local",
      message: "Database not connected yet — connect Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY) and sync from Admin, then this cron will process reminders daily.",
      scanned: 0, triggered: 0, emailed: 0, whatsapped: 0, details: [],
    });
  }

  const today = toISODate(new Date());
  const { clients, workspaces } = await getClientsDueForDigest(addDaysISO(today, -7), addDaysISO(today, 3));

  const summary = {
    ok: true,
    mode: emailConfigured() || whatsappConfigured() ? "live" : "preview",
    scanned: clients.length, triggered: 0, emailed: 0, whatsapped: 0,
    emailPlanned: 0, whatsappPlanned: 0, skipped: 0,
    details: [],
  };

  for (const client of clients) {
    const ws = workspaces[client.workspaceId] || {};
    const settings = { business: "SubAlert", currency: "USD", lang: "en", ...(ws.settings || {}) };
    const trigger = triggerFor(client, settings);
    if (!trigger) { summary.skipped++; continue; }

    summary.triggered++;
    const msgs = pickTemplates(client, settings, ws.templates || {});
    const entry = { client: client.name, service: client.service, trigger, email: null, whatsapp: null };

    if (client.email) {
      if (emailConfigured()) {
        const r = await sendEmail({ to: client.email, subject: msgs.emailSubject, text: msgs.emailBody });
        entry.email = r.ok ? "sent" : `failed: ${r.message}`;
        if (r.ok) summary.emailed++;
      } else { entry.email = "preview (connect Resend to send)"; summary.emailPlanned++; }
    }
    if (client.phone) {
      if (whatsappConfigured()) {
        const r = await sendWhatsApp({ to: client.phone, message: msgs.whatsapp });
        entry.whatsapp = r.ok ? "sent" : `failed: ${r.message}`;
        if (r.ok) summary.whatsapped++;
      } else { entry.whatsapp = "preview (connect WhatsApp Cloud API to send)"; summary.whatsappPlanned++; }
    }

    if (summary.details.length < 50) summary.details.push(entry);
  }

  return Response.json(summary);
}

export async function GET(req) { return handler(req); }
export async function POST(req) { return handler(req); }
