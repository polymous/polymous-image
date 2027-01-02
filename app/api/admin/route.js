// ── Superadmin (platform owner) API ─────────────────────────────────────
// ⚠ Every action re-checks the DATABASE user: role must be "superadmin".
// Owners ("sub-admin" sellers) can never reach this API — they only manage
// their own workspace through /api/store and /api/notify.

import { requireUser, unauthorized, forbidden, generateInviteCode, hashCode, hashPassword } from "@/lib/server/auth";
import {
  listUsers, listWorkspaces, getWorkspaceCounts, getState, putState,
  getUserById, updateUser, deleteUserAndWorkspace, publicUser,
  createInvite, listInvites, updateInvite,
} from "@/lib/server/supabase";

async function superadmin(req) {
  const user = await requireUser(req).catch(() => null);
  if (!user) return { error: unauthorized() };
  if (user.role !== "superadmin") return { error: forbidden("Superadmin access only.") };
  return { user };
}

export async function GET(req) {
  const { user, error } = await superadmin(req);
  if (error) return error;
  const resource = new URL(req.url).searchParams.get("resource") || "users";
  try {
    if (resource === "invites") {
      const invites = await listInvites();
      return Response.json({
        ok: true,
        invites: invites.map((i) => ({
          id: i.id, emailHint: i.email_hint || null, status: i.status,
          expiresAt: i.expires_at, createdAt: i.created_at, usedAt: i.used_at || null,
        })),
      });
    }
    if (resource === "workspace") {
      const workspaceId = new URL(req.url).searchParams.get("workspaceId") || "";
      if (!workspaceId) return Response.json({ ok: false, message: "workspaceId is required." }, { status: 400 });
      const state = await getState(workspaceId);
      return Response.json({ ok: true, state });
    }
    // resource=users (default)
    const [users, workspaces, counts] = await Promise.all([listUsers(), listWorkspaces(), getWorkspaceCounts()]);
    const wsById = Object.fromEntries(workspaces.map((w) => [w.id, w]));
    return Response.json({
      ok: true,
      users: users.map((u) => {
        const ws = wsById[u.workspace_id] || {};
        return {
          ...publicUser(u),
          workspaceName: ws.name || null,
          business: ws.settings?.business || null,
          plan: ws.settings?.plan || null,
          counts: counts[u.workspace_id] || { clients: 0, accounts: 0 },
        };
      }),
    });
  } catch (e) {
    return Response.json({ ok: false, message: String(e?.message || e) }, { status: 500 });
  }
}

export async function POST(req) {
  const { user, error } = await superadmin(req);
  if (error) return error;
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, message: "Invalid JSON body" }, { status: 400 });
  }
  const action = body?.action;
  try {
    if (action === "createInvite") {
      const days = Math.min(30, Math.max(1, Number(body.days) || 7));
      const code = generateInviteCode();
      const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
      await createInvite({ codeHash: hashCode(code), emailHint: String(body.emailHint || "").trim().toLowerCase() || null, createdBy: user.id, expiresAt });
      return Response.json({ ok: true, code, expiresAt }); // shown ONCE — share it with the seller
    }
    if (action === "revokeInvite") {
      await updateInvite(String(body.id || ""), { status: "revoked" });
      return Response.json({ ok: true });
    }
    if (action === "setUserStatus") {
      const target = await getUserById(String(body.userId || ""));
      if (!target) return Response.json({ ok: false, message: "User not found." }, { status: 404 });
      if (target.id === user.id) return Response.json({ ok: false, message: "You cannot suspend your own superadmin account." }, { status: 400 });
      const status = body.status === "suspended" ? "suspended" : "active";
      await updateUser(target.id, { status });
      return Response.json({ ok: true, status });
    }
    if (action === "resetPassword") {
      const target = await getUserById(String(body.userId || ""));
      if (!target) return Response.json({ ok: false, message: "User not found." }, { status: 404 });
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 10) return Response.json({ ok: false, message: "Password must be at least 10 characters." }, { status: 400 });
      await updateUser(target.id, { pass_hash: hashPassword(newPassword) });
      return Response.json({ ok: true });
    }
    if (action === "deleteUser") {
      const target = await getUserById(String(body.userId || ""));
      if (!target) return Response.json({ ok: false, message: "User not found." }, { status: 404 });
      if (target.id === user.id) return Response.json({ ok: false, message: "You cannot delete your own superadmin account." }, { status: 400 });
      if (target.role === "superadmin") {
        const supers = (await listUsers()).filter((u) => u.role === "superadmin");
        if (supers.length <= 1) return Response.json({ ok: false, message: "Cannot delete the last superadmin." }, { status: 400 });
      }
      await deleteUserAndWorkspace(target);
      return Response.json({ ok: true });
    }
    if (action === "extendPlan") {
      const target = await getUserById(String(body.userId || ""));
      if (!target?.workspace_id) return Response.json({ ok: false, message: "User has no workspace." }, { status: 400 });
      const days = Math.min(366, Math.max(1, Number(body.days) || 30));
      const state = await getState(target.workspace_id);
      const endsAt = new Date(Date.now() + days * 86400000).toISOString();
      await putState(target.workspace_id, {
        clients: state.clients, accounts: state.accounts, templates: state.templates,
        settings: { ...state.settings, plan: { status: "active", endsAt } },
      });
      return Response.json({ ok: true, endsAt });
    }
    if (action === "clientAction") {
      const workspaceId = String(body.workspaceId || "");
      const clientId = String(body.clientId || "");
      const op = body.op === "delete" ? "delete" : "renew";
      const state = await getState(workspaceId);
      let clients = state.clients || [];
      const found = clients.find((c) => c.id === clientId);
      if (!found) return Response.json({ ok: false, message: "Client not found in that workspace." }, { status: 404 });
      if (op === "delete") {
        clients = clients.filter((c) => c.id !== clientId);
      } else {
        const today = new Date().toISOString().slice(0, 10);
        const base = found.expiryDate >= today ? found.expiryDate : today;
        const d = new Date(base + "T12:00:00");
        d.setDate(d.getDate() + 30);
        const newExpiry = d.toISOString().slice(0, 10);
        clients = clients.map((c) => (c.id === clientId ? { ...c, startDate: found.expiryDate >= today ? found.expiryDate : today, expiryDate: newExpiry } : c));
      }
      await putState(workspaceId, { clients, accounts: state.accounts, settings: state.settings, templates: state.templates });
      return Response.json({ ok: true });
    }
    return Response.json({ ok: false, message: `Unknown action: ${action}` }, { status: 400 });
  } catch (e) {
    return Response.json({ ok: false, message: String(e?.message || e) }, { status: 500 });
  }
}
