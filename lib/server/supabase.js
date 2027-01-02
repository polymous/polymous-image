// ── Supabase server client (PostgREST over fetch, no SDK needed) ──────
// Server-only: uses SUPABASE_SERVICE_ROLE_KEY which must NEVER reach the
// browser. Active only when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set
// (Vercel → Settings → Environment Variables). Until then the app runs in
// local/demo mode on device storage — see app/admin for the setup checklist.

const URL_BASE = (process.env.SUPABASE_URL || process.env.SUPABASE_PROJECT_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

// Dev-only fallback when Supabase is not configured. globalThis-backed so
// it survives dev recompiles/module duplication within the same process.
const memAdminAuth = () => {
  if (!globalThis.__subalertAdminAuth) globalThis.__subalertAdminAuth = null;
  return globalThis.__subalertAdminAuth;
};

export function supabaseConfigured() {
  return Boolean(URL_BASE && KEY);
}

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

/** The single-admin workspace: env-pinned, else first row, else create. */
export async function getWorkspaceId() {
  const pinned = process.env.SUPABASE_WORKSPACE_ID;
  if (pinned) return pinned;
  const rows = await rest("workspaces?select=id&order=created_at.asc&limit=1");
  if (Array.isArray(rows) && rows[0]?.id) return rows[0].id;
  const created = await rest("workspaces", {
    method: "POST",
    body: { name: "SubAlert workspace", settings: {}, templates: {} },
    prefer: "return=representation",
  });
  return created[0].id;
}

// ── Row ↔ app-shape mapping ─────────────────────────────────────────────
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

// ── Whole-workspace state (used by the Admin sync API) ─────────────────
export async function getState() {
  const workspaceId = await getWorkspaceId();
  const [wsRows, clientRows, accountRows] = await Promise.all([
    rest(`workspaces?id=eq.${workspaceId}&select=*`),
    rest(`clients?workspace_id=eq.${workspaceId}&order=expiry_date.asc`),
    rest(`accounts?workspace_id=eq.${workspaceId}&order=renews_on.asc`),
  ]);
  const ws = wsRows?.[0] || {};
  const settings = { ...(ws.settings || {}) };
  delete settings.adminAuth; // password hash never leaves the server
  return {
    workspaceId,
    updatedAt: ws.updated_at || null,
    clients: (clientRows || []).map(toClient),
    accounts: (accountRows || []).map(toAccount),
    settings,
    templates: ws.templates || {},
  };
}

export async function getStateMeta() {
  const workspaceId = await getWorkspaceId();
  const [wsRows, clients, accounts] = await Promise.all([
    rest(`workspaces?id=eq.${workspaceId}&select=id,updated_at`),
    rest(`clients?workspace_id=eq.${workspaceId}&select=id`, { prefer: "count=exact" }),
    rest(`accounts?workspace_id=eq.${workspaceId}&select=id`, { prefer: "count=exact" }),
  ]);
  return {
    workspaceId,
    updatedAt: wsRows?.[0]?.updated_at || null,
    // PostgREST returns the rows; counts are their lengths for our scale.
    counts: { clients: (clients || []).length, accounts: (accounts || []).length },
  };
}

export async function putState({ clients = [], accounts = [], settings = {}, templates = {} }) {
  const workspaceId = await getWorkspaceId();
  const current = await rest(`workspaces?id=eq.${workspaceId}&select=settings`);
  const preservedAuth = current?.[0]?.settings?.adminAuth || null;
  const cleanSettings = { ...settings };
  delete cleanSettings.adminAuth;
  if (preservedAuth) cleanSettings.adminAuth = preservedAuth;
  await rest(`workspaces?id=eq.${workspaceId}`, {
    method: "PATCH",
    body: { settings: cleanSettings, templates, updated_at: new Date().toISOString() },
  });
  // Replace-all semantics for this single-admin workspace (small data).
  await rest(`clients?workspace_id=eq.${workspaceId}`, { method: "DELETE" });
  if (clients.length) {
    await rest("clients", { method: "POST", body: clients.map((c) => fromClient(c, workspaceId)) });
  }
  await rest(`accounts?workspace_id=eq.${workspaceId}`, { method: "DELETE" });
  if (accounts.length) {
    await rest("accounts", { method: "POST", body: accounts.map((a) => fromAccount(a, workspaceId)) });
  }
  return { workspaceId, counts: { clients: clients.length, accounts: accounts.length } };
}

export async function deleteState() {
  const workspaceId = await getWorkspaceId();
  await rest(`workspaces?id=eq.${workspaceId}`, { method: "DELETE" }); // cascades
  return { workspaceId };
}

// ── Cron: clients whose expiry falls in the reminder window ────────────
export async function getClientsDueForDigest(fromISO, toISO) {
  const rows = await rest(
    `clients?expiry_date=gte.${fromISO}&expiry_date=lte.${toISO}&order=expiry_date.asc&select=*`
  );
  const clients = (rows || []).map(toClient);
  if (!clients.length) return { clients: [], workspaces: {} };
  const wsIds = [...new Set((rows || []).map((r) => r.workspace_id))];
  const wsRows = await rest(`workspaces?id=in.(${wsIds.join(",")})&select=*`);
  const workspaces = {};
  for (const w of wsRows || []) workspaces[w.id] = w;
  const byId = {};
  (rows || []).forEach((r, i) => { byId[clients[i].id] = r.workspace_id; });
  return { clients: clients.map((c) => ({ ...c, workspaceId: byId[c.id] })), workspaces };
}

// ── Admin auth record (scrypt hash inside workspace settings) ───────────
// Stored server-side only; stripped from every browser-facing response.
export async function getAdminAuth() {
  if (!supabaseConfigured()) return memAdminAuth();
  const workspaceId = await getWorkspaceId();
  const rows = await rest(`workspaces?id=eq.${workspaceId}&select=settings`);
  return rows?.[0]?.settings?.adminAuth || null;
}

export async function setAdminAuth(record) {
  if (!supabaseConfigured()) { globalThis.__subalertAdminAuth = record; return; }
  const workspaceId = await getWorkspaceId();
  const rows = await rest(`workspaces?id=eq.${workspaceId}&select=settings`);
  const settings = { ...(rows?.[0]?.settings || {}), adminAuth: record };
  await rest(`workspaces?id=eq.${workspaceId}`, {
    method: "PATCH",
    body: { settings, updated_at: new Date().toISOString() },
  });
}
