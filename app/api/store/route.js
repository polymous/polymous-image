// ── Database sync API (Admin control) ──────────────────────────────────
// GET    /api/store?meta=1 → connection status + counts (no full dump)
// GET    /api/store        → full workspace state from Supabase
// POST   /api/store        → replace workspace state (clients/accounts/
//                            settings/templates) — used by Admin "Sync"
// DELETE /api/store        → wipe the workspace from the database
//
// Data lives in Supabase Postgres (supabase/schema.sql) via the server-only
// service_role key. When SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not
// set, every route answers mode:"local" and the app keeps working on
// device storage. Single-admin v1: in production, gate these routes with
// real auth (see README) before exposing multi-user data.

import { supabaseConfigured, getState, getStateMeta, putState, deleteState } from "@/lib/server/supabase";
import { getSession, unauthorized } from "@/lib/server/auth";

function flags() {
  return { cronSecret: Boolean(process.env.CRON_SECRET) };
}

export async function GET(req) {
  if (!getSession(req)) return unauthorized();
  if (!supabaseConfigured()) {
    return Response.json({ mode: "local", supabase: false, flags: flags(), message: "Database not connected yet (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing). The app is running on device storage." });
  }
  try {
    const wantsMeta = new URL(req.url).searchParams.get("meta") === "1";
    if (wantsMeta) {
      const meta = await getStateMeta();
      return Response.json({ mode: "supabase", supabase: true, flags: flags(), ...meta });
    }
    const state = await getState();
    return Response.json({
      mode: "supabase", supabase: true, flags: flags(),
      counts: { clients: state.clients.length, accounts: state.accounts.length },
      ...state,
    });
  } catch (e) {
    return Response.json({ mode: "error", supabase: true, flags: flags(), message: String(e?.message || e) }, { status: 500 });
  }
}

export async function POST(req) {
  if (!getSession(req)) return unauthorized();
  if (!supabaseConfigured()) {
    return Response.json({ mode: "local", supabase: false, flags: flags(), message: "Database not connected yet — nothing was synced." });
  }
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ mode: "error", message: "Invalid JSON body" }, { status: 400 });
  }
  try {
    const result = await putState({
      clients: Array.isArray(body.clients) ? body.clients : [],
      accounts: Array.isArray(body.accounts) ? body.accounts : [],
      settings: body.settings || {},
      templates: body.templates || {},
    });
    return Response.json({ ok: true, mode: "supabase", supabase: true, flags: flags(), ...result });
  } catch (e) {
    return Response.json({ mode: "error", message: String(e?.message || e) }, { status: 500 });
  }
}

export async function DELETE(req) {
  if (!getSession(req)) return unauthorized();
  if (!supabaseConfigured()) {
    return Response.json({ mode: "local", supabase: false, message: "Database not connected — nothing to wipe." });
  }
  try {
    const result = await deleteState();
    return Response.json({ ok: true, mode: "supabase", supabase: true, ...result });
  } catch (e) {
    return Response.json({ mode: "error", message: String(e?.message || e) }, { status: 500 });
  }
}
