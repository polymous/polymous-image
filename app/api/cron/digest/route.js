// ── Daily digest cron (all active workspaces) ────────────────────────────
// Vercel Cron: GET /api/cron/digest daily 12:00 UTC (07:00 Port-au-Prince).
// For every workspace whose owner account is ACTIVE, clients hitting a
// reminder trigger today get WhatsApp/email messages automatically when
// those providers are connected; otherwise a preview summary is returned.
// Suspended sellers are skipped entirely. Protected by CRON_SECRET.

import { supabaseConfigured, getCronData } from "@/lib/server/supabase";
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
    return Response.json({ ok: true, mode: "local", message: "Database not connected yet — connect Supabase and sync from Admin, then this cron processes reminders daily.", scanned: 0, triggered: 0, emailed: 0, whatsapped: 0, details: [] });
  }

  const today = toISODate(new Date());
  const workspaces = await getCronData(addDaysISO(today, -7), addDaysISO(today, 3));
  const summary = {
    ok: true,
    mode: emailConfigured() || whatsappConfigured() ? "live" : "preview",
    workspaces: workspaces.length,
    scanned: 0, triggered: 0, emailed: 0, whatsapped: 0,
    emailPlanned: 0, whatsappPlanned: 0, skipped: 0,
    details: [],
  };

  for (const ws of workspaces) {
    const settings = { business: "SubAlert", currency: "USD", lang: "en", ...(ws.settings || {}) };
    for (const client of ws.clients) {
      summary.scanned++;
      const trigger = triggerFor(client, settings);
      if (!trigger) { summary.skipped++; continue; }
      summary.triggered++;
      const msgs = pickTemplates(client, settings, ws.templates || {});
      const entry = { workspaceId: ws.workspaceId, client: client.name, service: client.service, trigger, email: null, whatsapp: null };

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
  }
  // Clients in the window but without triggers were counted in scanned only.
  return Response.json(summary);
}

export async function GET(req) { return handler(req); }
export async function POST(req) { return handler(req); }
