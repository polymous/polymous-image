// ── Data layer (server-only) ───────────────────────────────────────────
// Multi-tenant model:
//   workspaces ──< users (role: superadmin | owner, status: active|suspended)
//   workspaces ──< clients / accounts (each seller sees only their own)
//   invites    ──> users (invite-only owner registration)
//
// Production: Supabase Postgres via PostgREST (service_role key, server only).
// Development without env keys: an in-memory store on globalThis so the full
// multi-user flow stays testable locally. It is ephemeral by design.

import crypto from "node:crypto";

const URL_BASE = (process.env.SUPABASE_URL || process.env.SUPABASE_PROJECT_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export function supabaseConfigured() {
  return Boolean(URL_BASE && KEY);
}

// ── In-memory fallback (dev only) ────────────────────────────────────────
function memDB() {
  if (!globalThis.__subalertDB) {
    globalThis.__subalertDB = { workspaces: {}, users: [], invites: [] };
  }
  return globalThis.__subalertDB;
}
const memWs = (id) => memDB().workspaces[id] || null;
function memNewWorkspace({ name, settings = {}, templates = {} }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const ws = { id, name: name || "SubAlert workspace", owner_email: null, settings, templates, clients: [], accounts: [], created_at: now, updated_at: now };
  memDB().workspaces[id] = ws;
  return ws;
}

// ── PostgREST helper ─────────────────────────────────────────────────────
async function rest(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    throw new Error(`Supabase ${method} ${path} failed (${res.status}): ${typeof data === "string" ? data : JSON.stringify(data)}`);
  }
  return data;
}

// ── Mapping helpers ──────────────────────────────────────────────────────
const toClient = (r) => ({
  id: r.id, name: r.name, email: r.email || "", phone: r.phone || "",
  country: r.country || "HT", service: r.service || "netflix", plan: r.plan || "",
  price: Number(r.price) || 0, currency: r.currency || "USD",
  startDate: r.start_date || "", expiryDate: r.expiry_date || "",
  notes: r.notes || "", demo: Boolean(r.is_demo), notifications: r.notifications || [],
});
const fromClient = (c, workspaceId) => ({
  id: c.id, workspace_id: workspaceId, name: c.name, email: c.email || null,
  phone: c.phone || null, country: c.country || null, service: c.service || null,
  plan: c.plan || null, price: Number(c.price) || 0, currency: c.currency || null,
  start_date: c.startDate || null, expiry_date: c.expiryDate || null,
  notes: c.notes || null, is_demo: Boolean(c.demo),
  notifications: c.notifications || [], updated_at: new Date().toISOString(),
});
const toAccount = (r) => ({
  id: r.id, service: r.service || "netflix", label: r.label, holder: r.holder || "",
  renewsOn: r.renews_on || "", cost: Number(r.cost) || 0, currency: r.currency || "USD",
  slots: r.slots || "", demo: Boolean(r.is_demo),
});
const fromAccount = (a, workspaceId) => ({
  id: a.id, workspace_id: workspaceId, service: a.service || null, label: a.label,
  holder: a.holder || null, renews_on: a.renewsOn || null,
  cost: Number(a.cost) || 0, currency: a.currency || null, slots: a.slots || null,
  is_demo: Boolean(a.demo), updated_at: new Date().toISOString(),
});
export const publicUser = (u) => u && ({
  id: u.id, email: u.email, role: u.role, workspaceId: u.workspace_id,
  status: u.status, createdAt: u.created_at, lastLoginAt: u.last_login_at || null,
});
const stripLegacyAuth = (settings) => {
  const s = { ...(settings || {}) };
  delete s.adminAuth;
  return s;
};

// ── Workspaces & whole-workspace state ───────────────────────────────────
export async function createWorkspace({ name, settings = {}, templates = {} }) {
  if (!supabaseConfigured()) return memNewWorkspace({ name, settings, templates });
  const rows = await rest("workspaces", {
    method: "POST",
    body: { name: name || "SubAlert workspace", settings, templates },
    prefer: "return=representation",
  });
  return rows[0];
}

export async function getWorkspace(id) {
  if (!id) return null;
  if (!supabaseConfigured()) return memWs(id);
  const rows = await rest(`workspaces?id=eq.${id}&select=*`);
  return rows?.[0] || null;
}

async function firstWorkspaceId() {
  if (!supabaseConfigured()) {
    return Object.values(memDB().workspaces)[0]?.id || null;
  }
  const rows = await rest("workspaces?select=id&order=created_at.asc&limit=1");
  return rows?.[0]?.id || null;
}

export async function getState(workspaceId) {
  if (!supabaseConfigured()) {
    const ws = memWs(workspaceId);
    if (!ws) return { workspaceId, name: null, updatedAt: null, clients: [], accounts: [], settings: {}, templates: {} };
    return {
      workspaceId, name: ws.name, updatedAt: ws.updated_at,
      clients: ws.clients, accounts: ws.accounts,
      settings: stripLegacyAuth(ws.settings), templates: ws.templates || {},
    };
  }
  const [wsRows, clientRows, accountRows] = await Promise.all([
    rest(`workspaces?id=eq.${workspaceId}&select=*`),
    rest(`clients?workspace_id=eq.${workspaceId}&order=expiry_date.asc`),
    rest(`accounts?workspace_id=eq.${workspaceId}&order=renews_on.asc`),
  ]);
  const ws = wsRows?.[0] || {};
  return {
    workspaceId, name: ws.name || null, updatedAt: ws.updated_at || null,
    clients: (clientRows || []).map(toClient),
    accounts: (accountRows || []).map(toAccount),
    settings: stripLegacyAuth(ws.settings), templates: ws.templates || {},
  };
}

export async function getStateMeta(workspaceId) {
  if (!supabaseConfigured()) {
    const ws = memWs(workspaceId);
    return { workspaceId, updatedAt: ws?.updated_at || null, counts: { clients: ws?.clients?.length || 0, accounts: ws?.accounts?.length || 0 } };
  }
  const [wsRows, clients, accounts] = await Promise.all([
    rest(`workspaces?id=eq.${workspaceId}&select=id,updated_at`),
    rest(`clients?workspace_id=eq.${workspaceId}&select=id`),
    rest(`accounts?workspace_id=eq.${workspaceId}&select=id`),
  ]);
  return {
    workspaceId, updatedAt: wsRows?.[0]?.updated_at || null,
    counts: { clients: (clients || []).length, accounts: (accounts || []).length },
  };
}

export async function putState(workspaceId, { clients = [], accounts = [], settings = {}, templates = {} }) {
  const clean = stripLegacyAuth(settings);
  if (!supabaseConfigured()) {
    const ws = memWs(workspaceId);
    if (!ws) throw new Error("Workspace not found");
    ws.clients = clients; ws.accounts = accounts;
    ws.settings = clean; ws.templates = templates;
    ws.updated_at = new Date().toISOString();
    return { counts: { clients: clients.length, accounts: accounts.length } };
  }
  await rest(`workspaces?id=eq.${workspaceId}`, {
    method: "PATCH",
    body: { settings: clean, templates, updated_at: new Date().toISOString() },
  });
  await rest(`clients?workspace_id=eq.${workspaceId}`, { method: "DELETE" });
  if (clients.length) await rest("clients", { method: "POST", body: clients.map((c) => fromClient(c, workspaceId)) });
  await rest(`accounts?workspace_id=eq.${workspaceId}`, { method: "DELETE" });
  if (accounts.length) await rest("accounts", { method: "POST", body: accounts.map((a) => fromAccount(a, workspaceId)) });
  return { counts: { clients: clients.length, accounts: accounts.length } };
}

/** Wipe a workspace's data (keeps the workspace + its users intact). */
export async function deleteState(workspaceId) {
  if (!supabaseConfigured()) {
    const ws = memWs(workspaceId);
    if (ws) { ws.clients = []; ws.accounts = []; ws.settings = {}; ws.templates = {}; ws.updated_at = new Date().toISOString(); }
    return { workspaceId };
  }
  await Promise.all([
    rest(`clients?workspace_id=eq.${workspaceId}`, { method: "DELETE" }),
    rest(`accounts?workspace_id=eq.${workspaceId}`, { method: "DELETE" }),
  ]);
  await rest(`workspaces?id=eq.${workspaceId}`, {
    method: "PATCH",
    body: { settings: {}, templates: {}, updated_at: new Date().toISOString() },
  });
  return { workspaceId };
}

// ── Users ────────────────────────────────────────────────────────────────
export async function getUserByEmail(email) {
  const e = String(email || "").toLowerCase();
  if (!supabaseConfigured()) return memDB().users.find((u) => u.email === e) || null;
  const rows = await rest(`users?email=eq.${encodeURIComponent(e)}&select=*`);
  return rows?.[0] || null;
}
export async function getUserById(id) {
  if (!id) return null;
  if (!supabaseConfigured()) return memDB().users.find((u) => u.id === id) || null;
  const rows = await rest(`users?id=eq.${id}&select=*`);
  return rows?.[0] || null;
}
export async function listUsers() {
  if (!supabaseConfigured()) return [...memDB().users];
  return (await rest("users?select=*&order=created_at.asc")) || [];
}
export async function createUser({ email, passHash, role, workspaceId }) {
  const now = new Date().toISOString();
  if (!supabaseConfigured()) {
    const u = { id: crypto.randomUUID(), email: String(email).toLowerCase(), pass_hash: passHash, role, workspace_id: workspaceId, status: "active", created_at: now, updated_at: now, last_login_at: null };
    memDB().users.push(u);
    return u;
  }
  const rows = await rest("users", {
    method: "POST",
    body: { email: String(email).toLowerCase(), pass_hash: passHash, role, workspace_id: workspaceId },
    prefer: "return=representation",
  });
  return rows[0];
}
export async function updateUser(id, patch) {
  const body = { ...patch, updated_at: new Date().toISOString() };
  if (!supabaseConfigured()) {
    const u = memDB().users.find((x) => x.id === id);
    if (u) Object.assign(u, body);
    return u || null;
  }
  const rows = await rest(`users?id=eq.${id}`, { method: "PATCH", body, prefer: "return=representation" });
  return rows?.[0] || null;
}
/** Delete a user AND their workspace (with all clients/accounts). Superadmins are protected by route logic. */
export async function deleteUserAndWorkspace(user) {
  if (!supabaseConfigured()) {
    memDB().users = memDB().users.filter((u) => u.id !== user.id);
    // Remove co-members of the same workspace, then the workspace itself.
    memDB().users = memDB().users.filter((u) => u.workspace_id !== user.workspace_id);
    delete memDB().workspaces[user.workspace_id];
    return;
  }
  if (user.workspace_id) {
    await rest(`workspaces?id=eq.${user.workspace_id}`, { method: "DELETE" }); // cascades users/clients/accounts
  } else {
    await rest(`users?id=eq.${user.id}`, { method: "DELETE" });
  }
}
export async function touchLogin(id) {
  return updateUser(id, { last_login_at: new Date().toISOString() }).catch(() => null);
}

// ── Legacy single-admin migration ────────────────────────────────────────
// The previous version stored ONE admin record inside workspace settings
// (settings.adminAuth). Convert it to a proper superadmin user — same
// email + password keep working — then remove the legacy record.
export async function ensureLegacyMigration() {
  const users = await listUsers().catch(() => []);
  if (users.length) return false;
  const wsId = await firstWorkspaceId().catch(() => null);
  if (!wsId) return false;
  let legacy = null;
  if (!supabaseConfigured()) {
    legacy = memWs(wsId)?.settings?.adminAuth || null;
  } else {
    const rows = await rest(`workspaces?id=eq.${wsId}&select=settings`).catch(() => []);
    legacy = rows?.[0]?.settings?.adminAuth || null;
  }
  if (!legacy?.email || !legacy?.passHash) return false;
  await createUser({ email: legacy.email, passHash: legacy.passHash, role: "superadmin", workspaceId: wsId });
  // Remove the legacy record so it can never be used again.
  if (!supabaseConfigured()) {
    const ws = memWs(wsId);
    if (ws) delete ws.settings.adminAuth;
  } else {
    const rows = await rest(`workspaces?id=eq.${wsId}&select=settings`);
    const settings = { ...(rows?.[0]?.settings || {}) };
    delete settings.adminAuth;
    await rest(`workspaces?id=eq.${wsId}`, { method: "PATCH", body: { settings } });
  }
  return true;
}

// ── Invites ──────────────────────────────────────────────────────────────
export async function createInvite({ codeHash, emailHint, createdBy, expiresAt }) {
  const now = new Date().toISOString();
  if (!supabaseConfigured()) {
    const inv = { id: crypto.randomUUID(), code_hash: codeHash, email_hint: emailHint || null, created_by: createdBy || null, status: "active", expires_at: expiresAt, used_at: null, used_by: null, created_at: now };
    memDB().invites.push(inv);
    return inv;
  }
  const rows = await rest("invites", {
    method: "POST",
    body: { code_hash: codeHash, email_hint: emailHint || null, created_by: createdBy || null, expires_at: expiresAt },
    prefer: "return=representation",
  });
  return rows[0];
}
export async function getInviteByHash(codeHash) {
  if (!supabaseConfigured()) return memDB().invites.find((i) => i.code_hash === codeHash) || null;
  const rows = await rest(`invites?code_hash=eq.${encodeURIComponent(codeHash)}&select=*`);
  return rows?.[0] || null;
}
export async function updateInvite(id, patch) {
  if (!supabaseConfigured()) {
    const inv = memDB().invites.find((i) => i.id === id);
    if (inv) Object.assign(inv, patch);
    return inv || null;
  }
  const rows = await rest(`invites?id=eq.${id}`, { method: "PATCH", body: patch, prefer: "return=representation" });
  return rows?.[0] || null;
}
export async function listInvites() {
  if (!supabaseConfigured()) return [...memDB().invites].reverse(); // newest first, like the DB query
  return (await rest("invites?select=*&order=created_at.desc")) || [];
}

// ── Cron: due clients across ACTIVE workspaces ───────────────────────────
export async function getCronData(fromISO, toISO) {
  if (!supabaseConfigured()) {
    const db = memDB();
    const activeWs = new Set(db.users.filter((u) => u.status === "active").map((u) => u.workspace_id));
    const out = [];
    for (const ws of Object.values(db.workspaces)) {
      if (!activeWs.has(ws.id)) continue;
      const clients = (ws.clients || []).filter((c) => c.expiryDate >= fromISO && c.expiryDate <= toISO);
      if (clients.length) out.push({ workspaceId: ws.id, settings: stripLegacyAuth(ws.settings), templates: ws.templates || {}, clients });
    }
    return out;
  }
  const [wsRows, userRows, clientRows] = await Promise.all([
    rest("workspaces?select=*"),
    rest("users?select=workspace_id,status"),
    rest(`clients?expiry_date=gte.${fromISO}&expiry_date=lte.${toISO}&order=expiry_date.asc&select=*`),
  ]);
  const activeWs = new Set((userRows || []).filter((u) => u.status === "active").map((u) => u.workspace_id));
  const byId = {};
  for (const w of wsRows || []) byId[w.id] = w;
  const grouped = {};
  for (const r of clientRows || []) {
    if (!activeWs.has(r.workspace_id)) continue;
    (grouped[r.workspace_id] ||= []).push(toClient(r));
  }
  return Object.entries(grouped).map(([workspaceId, clients]) => ({
    workspaceId,
    settings: stripLegacyAuth(byId[workspaceId]?.settings),
    templates: byId[workspaceId]?.templates || {},
    clients,
  }));
}

/** Counts per workspace (for the superadmin overview). */
export async function getWorkspaceCounts() {
  if (!supabaseConfigured()) {
    const out = {};
    for (const ws of Object.values(memDB().workspaces)) {
      out[ws.id] = { clients: ws.clients?.length || 0, accounts: ws.accounts?.length || 0 };
    }
    return out;
  }
  const [cs, as] = await Promise.all([
    rest("clients?select=workspace_id"),
    rest("accounts?select=workspace_id"),
  ]);
  const out = {};
  for (const r of cs || []) out[r.workspace_id] = out[r.workspace_id] || { clients: 0, accounts: 0 }, out[r.workspace_id].clients++;
  for (const r of as || []) out[r.workspace_id] = out[r.workspace_id] || { clients: 0, accounts: 0 }, out[r.workspace_id].accounts++;
  return out;
}
export async function listWorkspaces() {
  if (!supabaseConfigured()) return Object.values(memDB().workspaces).map((w) => ({ id: w.id, name: w.name, settings: stripLegacyAuth(w.settings), created_at: w.created_at }));
  const rows = await rest("workspaces?select=*&order=created_at.asc");
  return (rows || []).map((w) => ({ id: w.id, name: w.name, settings: stripLegacyAuth(w.settings), created_at: w.created_at }));
}
