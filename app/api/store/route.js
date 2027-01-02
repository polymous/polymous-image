// ── Per-workspace database sync API ─────────────────────────────────────
// Every signed-in user reads/writes ONLY their own workspace. The
// superadmin may additionally READ any workspace (?workspaceId=) for
// oversight, but sync-push and wipes are always scoped to the caller's
// own workspace so one seller can never overwrite another's data.
// Answers mode:"local" until Supabase env vars are set (device storage).

import { supabaseConfigured, getState, getStateMeta, putState, deleteState } from "@/lib/server/supabase";
import { requireUser, unauthorized, forbidden } from "@/lib/server/auth";

function flags() { return { cronSecret: Boolean(process.env.CRON_SECRET) }; }

function targetWorkspace(req, user, { write = false } = {}) {
  const url = new URL(req.url);
  const wanted = url.searchParams.get("workspaceId") || "";
  if (!wanted || wanted === user.workspaceId) return { workspaceId: user.workspaceId };
  if (write) return { error: forbidden("You can only sync data to your own workspace.") };
  if (user.role !== "superadmin") return { error: forbidden("That workspace belongs to another account.") };
  return { workspaceId: wanted };
}

export async function GET(req) {
  const user = await requireUser(req).catch(() => null);
  if (!user) return unauthorized();
  const t = targetWorkspace(req, user);
  if (t.error) return t.error;
  if (!supabaseConfigured()) {
    const state = await getState(t.workspaceId).catch(() => null);
    return Response.json({ mode: "local", supabase: false, flags: flags(), role: user.role, workspaceId: t.workspaceId, counts: { clients: state?.clients?.length || 0, accounts: state?.accounts?.length || 0 }, state, message: "Database not connected yet (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing). Dev memory store shown." });
  }
  try {
    const wantsMeta = new URL(req.url).searchParams.get("meta") === "1";
    if (wantsMeta) {
      const meta = await getStateMeta(t.workspaceId);
      return Response.json({ mode: "supabase", supabase: true, flags: flags(), role: user.role, ...meta });
    }
    const state = await getState(t.workspaceId);
    return Response.json({
      mode: "supabase", supabase: true, flags: flags(), role: user.role,
      counts: { clients: state.clients.length, accounts: state.accounts.length },
      ...state,
    });
  } catch (e) {
    return Response.json({ mode: "error", supabase: true, flags: flags(), message: String(e?.message || e) }, { status: 500 });
  }
}

export async function POST(req) {
  const user = await requireUser(req).catch(() => null);
  if (!user) return unauthorized();
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ mode: "error", message: "Invalid JSON body" }, { status: 400 });
  }
  if (body.workspaceId && body.workspaceId !== user.workspaceId) {
    return forbidden("You can only sync data to your own workspace.");
  }
  try {
    const result = await putState(user.workspaceId, {
      clients: Array.isArray(body.clients) ? body.clients : [],
      accounts: Array.isArray(body.accounts) ? body.accounts : [],
      settings: body.settings || {},
      templates: body.templates || {},
    });
    return Response.json({ ok: true, mode: supabaseConfigured() ? "supabase" : "local", supabase: supabaseConfigured(), flags: flags(), workspaceId: user.workspaceId, ...result });
  } catch (e) {
    return Response.json({ mode: "error", message: String(e?.message || e) }, { status: 500 });
  }
}

export async function DELETE(req) {
  const user = await requireUser(req).catch(() => null);
  if (!user) return unauthorized();
  const t = targetWorkspace(req, user, { write: true });
  if (t.error) return t.error;
  if (!supabaseConfigured()) {
    return Response.json({ mode: "local", supabase: false, message: "Database not connected — nothing to wipe." });
  }
  try {
    const result = await deleteState(user.workspaceId);
    return Response.json({ ok: true, mode: "supabase", supabase: true, ...result });
  } catch (e) {
    return Response.json({ mode: "error", message: String(e?.message || e) }, { status: 500 });
  }
}
