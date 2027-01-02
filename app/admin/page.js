"use client";
// ── Admin control center ───────────────────────────────────────────────
// You are the admin/owner of this workspace. From here you fully control
// the data: database connection & sync (Supabase), channel/cron status,
// every client, the notification history, exports and wipes — on this
// device and, once connected, in the shared database (which you also own
// and can inspect row-by-row in the Supabase Table Editor).
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import {
  IconDatabase, IconShield, IconCheck, IconDownload, IconTrash, IconRenew, IconSend, IconAlert,
} from "@/components/Icons";
import {
  KEYS, DEFAULT_SETTINGS, useLocalState, defaultTemplates, allNotifications,
} from "@/lib/store";
import {
  SERVICES, statusOf, fmtDate, money, renewedExpiry, todayISO,
  downloadFile, dueReason,
} from "@/lib/utils";

export default function AdminPage() {
  const [clients, setClients] = useLocalState(KEYS.clients, []);
  const [accounts, setAccounts] = useLocalState(KEYS.accounts, []);
  const [settings, setSettings] = useLocalState(KEYS.settings, DEFAULT_SETTINGS);
  const [templates, setTemplates] = useLocalState(KEYS.templates, defaultTemplates());
  const [db, setDb] = useState(null);
  const [meEmail, setMeEmail] = useState("");
  const [meRole, setMeRole] = useState("");
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [platformUsers, setPlatformUsers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteHint, setInviteHint] = useState("");
  const [inviteDays, setInviteDays] = useState(7);
  const [inviteResult, setInviteResult] = useState(null);
  const [selectedWs, setSelectedWs] = useState("");
  const [wsClients, setWsClients] = useState([]);
  const [wsName, setWsName] = useState("");
  const [channels, setChannels] = useState({ email: false, whatsapp: false });
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 4200); };

  const refreshMeta = async () => {
    try {
      const r = await fetch("/api/store?meta=1");
      setDb(await r.json());
    } catch {
      setDb({ mode: "error", supabase: false, message: "Could not reach the server." });
    }
  };

  useEffect(() => {
    refreshMeta();
    fetch("/api/notify/status").then((r) => r.json()).then(setChannels).catch(() => {});
    fetch("/api/auth/me").then((r) => r.json()).then((m) => {
      if (m.email) setMeEmail(m.email);
      if (m.role) setMeRole(m.role);
      if (m.role === "superadmin") loadPlatform();
    }).catch(() => {});
  }, []);

  const dbConnected = Boolean(db?.supabase);
  const totalNotifications = useMemo(() => allNotifications(clients).length, [clients]);
  const dueToday = useMemo(() => clients.filter((c) => dueReason(c)), [clients]);
  const demoCount = clients.filter((c) => c.demo).length + accounts.filter((a) => a.demo).length;

  // ── Database sync ───────────────────────────────────────────────────
  const syncToDb = async () => {
    setBusy("sync");
    try {
      const r = await (await fetch("/api/store", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clients, accounts, settings, templates }),
      })).json();
      if (r.mode === "unauthorized") say("Session expired — please sign in again.");
      else if (r.mode === "local") say("Database not connected yet — see the 4 setup steps on this page, then sync.");
      else if (r.ok) say(`Synced to database: ${r.counts?.clients ?? clients.length} clients, ${r.counts?.accounts ?? accounts.length} accounts.`);
      else say(r.message || "Sync failed.");
    } catch { say("Sync failed — check your connection and try again."); }
    setBusy(""); refreshMeta();
  };

  const loadFromDb = async () => {
    setBusy("load");
    try {
      const r = await (await fetch("/api/store")).json();
      if (r.mode === "local") { say("Database not connected yet — nothing to load."); setBusy(""); return; }
      if (r.mode === "error") { say(r.message || "Could not load from database."); setBusy(""); return; }
      const n = (r.clients || []).length;
      if (!confirm(`Load ${n} clients and ${(r.accounts || []).length} accounts from the database into this device? This replaces the device copy (the database stays untouched).`)) { setBusy(""); return; }
      setClients(r.clients || []);
      setAccounts(r.accounts || []);
      if (r.settings && Object.keys(r.settings).length) setSettings({ ...DEFAULT_SETTINGS, ...r.settings });
      if (r.templates && (r.templates.en || r.templates.kr)) setTemplates(r.templates);
      say("Database copy loaded onto this device.");
    } catch { say("Load failed — check your connection and try again."); }
    setBusy(""); refreshMeta();
  };

  const wipeDb = async () => {
    if (!confirm("Delete ALL data from the DATABASE (clients, accounts, settings, templates)? This cannot be undone. The copy on this device stays until you wipe it too.")) return;
    if (!confirm("Really wipe the database?")) return;
    setBusy("wipe");
    try {
      const r = await (await fetch("/api/store", { method: "DELETE" })).json();
      say(r.mode === "local" ? "Database not connected — nothing to wipe." : "Database wiped.");
    } catch { say("Wipe failed."); }
    setBusy(""); refreshMeta();
  };

  // ── Local admin actions ─────────────────────────────────────────────
  const renew = (client) => {
    const wasExpired = statusOf(client).key === "expired";
    const newExpiry = renewedExpiry(client, 30);
    setClients((cs) => cs.map((c) => (c.id === client.id ? { ...c, startDate: wasExpired ? todayISO() : c.expiryDate, expiryDate: newExpiry } : c)));
    say(`${client.name} renewed until ${fmtDate(newExpiry)}.`);
  };
  const removeClient = (c) => {
    if (!confirm(`Admin delete: remove ${c.name} and their history?`)) return;
    setClients((cs) => cs.filter((x) => x.id !== c.id));
    say(`${c.name} deleted.`);
  };
  const clearHistory = () => {
    if (!confirm("Clear every client's notification history on this device?")) return;
    setClients((cs) => cs.map((c) => ({ ...c, notifications: [] })));
    say("Notification history cleared.");
  };
  const removeDemo = () => {
    setClients((cs) => cs.filter((c) => !c.demo));
    setAccounts((cs) => cs.filter((a) => !a.demo));
    say("Demo data removed (sync afterwards to update the database).");
  };
  const exportBackup = () => {
    downloadFile("subalert-admin-backup.json", JSON.stringify({ app: "subalert", exportedAt: new Date().toISOString(), clients, accounts, settings, templates }, null, 2), "application/json");
    say("Full backup downloaded.");
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.next.length < 10) return say("New password must be at least 10 characters.");
    if (pw.next !== pw.confirm) return say("New passwords do not match.");
    setBusy("pw");
    try {
      const r = await (await fetch("/api/auth/change-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current: pw.current, next: pw.next }),
      })).json();
      if (r.ok) { setPw({ current: "", next: "", confirm: "" }); say("Admin password changed."); }
      else say(r.message || "Could not change password.");
    } catch { say("Network error — try again."); }
    setBusy("");
  };

  // ── Platform (superadmin only) ──────────────────────────────────────
  const loadPlatform = async () => {
    try {
      const [u, i] = await Promise.all([
        fetch("/api/admin?resource=users").then((r) => r.json()),
        fetch("/api/admin?resource=invites").then((r) => r.json()),
      ]);
      if (u.users) setPlatformUsers(u.users);
      if (i.invites) setInvites(i.invites);
    } catch {}
  };
  const adminPost = async (body) =>
    (await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
  const createInvite = async () => {
    setBusy("invite");
    const r = await adminPost({ action: "createInvite", emailHint: inviteHint.trim() || undefined, days: Number(inviteDays) || 7 });
    if (r.ok) { setInviteResult(r); say("Invite created — share the code/link with the seller (shown once)."); loadPlatform(); }
    else say(r.message || "Could not create invite.");
    setBusy("");
  };
  const revokeInvite = async (id) => {
    if (!confirm("Revoke this invite code?")) return;
    await adminPost({ action: "revokeInvite", id });
    loadPlatform();
  };
  const setUserStatus = async (u) => {
    const status = u.status === "active" ? "suspended" : "active";
    if (!confirm(`${status === "suspended" ? "Suspend" : "Reactivate"} ${u.email}? ${status === "suspended" ? "They will be blocked from signing in immediately." : ""}`)) return;
    const r = await adminPost({ action: "setUserStatus", userId: u.id, status });
    if (r.ok) { say(`${u.email} ${status === "suspended" ? "suspended" : "reactivated"}.`); loadPlatform(); }
    else say(r.message || "Failed.");
  };
  const resetUserPassword = async (u) => {
    const np = prompt(`Set a TEMPORARY password for ${u.email} (10+ characters).\nShare it with them privately — they should change it right after signing in:`);
    if (!np) return;
    const r = await adminPost({ action: "resetPassword", userId: u.id, newPassword: np });
    say(r.ok ? "Temporary password set. Tell the seller privately." : (r.message || "Failed."));
  };
  const deletePlatformUser = async (u) => {
    if (!confirm(`DELETE ${u.email} and their ENTIRE workspace (all clients and accounts)? This cannot be undone.`)) return;
    const r = await adminPost({ action: "deleteUser", userId: u.id });
    if (r.ok) { say("User and workspace deleted."); loadPlatform(); }
    else say(r.message || "Failed.");
  };
  const extendPlan = async (u) => {
    const r = await adminPost({ action: "extendPlan", userId: u.id, days: 365 });
    if (r.ok) { say(`${u.email}: plan extended 365 days (to ${fmtDate(String(r.endsAt).slice(0, 10))}).`); loadPlatform(); }
    else say(r.message || "Failed.");
  };
  const loadWorkspaceClients = async (wsId) => {
    setBusy("wsload");
    try {
      const r = await (await fetch(`/api/admin?resource=workspace&workspaceId=${wsId}`)).json();
      setWsClients(r.state?.clients || []);
      setWsName(r.state?.name || "");
    } catch { say("Could not load that workspace."); }
    setBusy("");
  };
  const wsClientAction = async (c, op) => {
    if (op === "delete" && !confirm(`Delete ${c.name} from that workspace?`)) return;
    const r = await adminPost({ action: "clientAction", workspaceId: selectedWs, clientId: c.id, op });
    if (r.ok) { say(op === "delete" ? "Client deleted." : "Client renewed (+30 days)."); loadWorkspaceClients(selectedWs); loadPlatform(); }
    else say(r.message || "Failed.");
  };

  const envRow = (label, on, hint) => (
    <div className="kv">
      <span className="k" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span className="conn-dot" style={{ background: on ? "var(--green)" : "#f59e0b", marginTop: 0 }} /> {label}
      </span>
      <span className="v" style={{ fontWeight: 500, color: "var(--muted)", fontSize: 12.5 }}>{hint}</span>
    </div>
  );

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title" style={{ display: "flex", alignItems: "center", gap: 10 }}><IconShield size={26} /> Admin control</h1>
          <p className="page-sub">Full control as workspace owner — database, channels, automation, all clients and data wipes.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-ghost" onClick={exportBackup}><IconDownload size={17} /> Full backup</button>
          <Link href="/notify" className="btn btn-primary"><IconSend size={17} /> Notification center</Link>
        </div>
      </div>

      <div className="stack" style={{ maxWidth: 920 }}>
        {/* ── Database ── */}
        <section className="card card-pad" aria-label="Database">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <h2 className="card-title" style={{ display: "flex", gap: 9, alignItems: "center" }}>
                <IconDatabase size={19} /> Database (Supabase Postgres)
                <span className={`status-pill ${dbConnected ? "st-active" : "st-expiring"}`}>
                  {!db ? "Checking…" : dbConnected ? "Connected" : "Local demo"}
                </span>
              </h2>
              <p className="card-sub">
                {dbConnected
                  ? `Connected. Workspace ${db.workspaceId ? String(db.workspaceId).slice(0, 8) + "…" : ""} holds ${db.counts?.clients ?? 0} clients and ${db.counts?.accounts ?? 0} accounts${db.updatedAt ? `, last synced ${fmtDate(String(db.updatedAt).slice(0, 10))}` : ""}. You also own this data in the Supabase dashboard (Table Editor) — full row-level control.`
                  : "Not connected yet: data lives only in this browser. Connect a free Supabase project (4 steps below) to make it the shared, backed-up database your cron and every device use."}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 16 }}>
            <button type="button" className="btn btn-primary" onClick={syncToDb} disabled={busy === "sync"}>
              <IconDatabase size={16} /> {busy === "sync" ? "Syncing…" : "Sync this device → database"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={loadFromDb} disabled={busy === "load"}>
              {busy === "load" ? "Loading…" : "Load database → this device"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={refreshMeta}>Refresh status</button>
          </div>

          {!dbConnected && (
            <ol style={{ margin: "18px 0 0", paddingLeft: 20, fontSize: 13.5, color: "var(--ink-2)", display: "flex", flexDirection: "column", gap: 7 }}>
              <li>Create a free project at <strong>supabase.com</strong> (you own it — full control, free tier is plenty).</li>
              <li>In Supabase: <strong>SQL Editor</strong> → paste <code>supabase/schema.sql</code> from this repo → <strong>Run</strong>.</li>
              <li>On Vercel (<strong>subalert project → Settings → Environment Variables</strong>) add <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> (Project Settings → API). <strong>Never paste keys in chat.</strong></li>
              <li>Redeploy on Vercel, come back here and tap <strong>Sync this device → database</strong>.</li>
            </ol>
          )}
          <p className="hint" style={{ marginTop: 12 }}>
            This device currently holds {clients.length} clients · {accounts.length} accounts · {totalNotifications} logged notifications
            {demoCount > 0 ? ` · ${demoCount} demo records` : ""}.
          </p>
        </section>

        {/* ── System & automation ── */}
        <section className="card card-pad" aria-label="System status">
          <h2 className="card-title">System &amp; automation</h2>
          <p className="card-sub">Set these as Vercel environment variables (Production). The app shows status only — values never reach the browser.</p>
          <div style={{ marginTop: 12 }}>
            {envRow("Database — SUPABASE_URL + SERVICE_ROLE_KEY", dbConnected, dbConnected ? "connected" : db?.mode === "error" ? `error — check keys (${db.message || ""})` : "missing — steps above")}
            {envRow("Email — RESEND_API_KEY + EMAIL_FROM", channels.email, channels.email ? "connected — auto-send on" : "missing — free at resend.com")}
            {envRow("WhatsApp — WHATSAPP_TOKEN + PHONE_ID", channels.whatsapp, channels.whatsapp ? "connected — auto-send on" : "missing — Meta Cloud API (README)")}
            {envRow("Cron — CRON_SECRET", Boolean(db?.flags?.cronSecret), db?.flags?.cronSecret ? "set — daily digest secured" : "optional — set any secret string")}
          </div>
          <div className="kv" style={{ marginTop: 6 }}>
            <span className="k">Daily automatic digest (Vercel Cron, 12:00 UTC = 07:00 Port-au-Prince)</span>
            <span className="v">{dbConnected ? "Active — reads the database" : "Activates after database sync"}</span>
          </div>
          <div className="kv">
            <span className="k">Would trigger today (from this device)</span>
            <span className="v">{dueToday.length} client{dueToday.length === 1 ? "" : "s"}</span>
          </div>
          {dueToday.length > 0 && (
            <p className="small" style={{ marginTop: 10 }}>
              {dueToday.map((c) => `${c.name} (${SERVICES[c.service]?.label || c.service}, ${dueReason(c).toLowerCase()})`).join(" · ")}
            </p>
          )}
        </section>

        {/* ── All clients (admin override) ── */}
        <section className="card" aria-label="All clients">
          <div className="card-pad" style={{ paddingBottom: 6 }}>
            <h2 className="card-title">All clients — admin override</h2>
            <p className="card-sub">Every client on this device, with owner shortcuts. Normal management lives in Clients.</p>
          </div>
          {clients.length === 0 ? (
            <p className="card-sub" style={{ padding: "6px 20px 20px" }}>No clients yet.</p>
          ) : (
            <div>
              {[...clients].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)).map((c) => {
                const st = statusOf(c);
                const service = SERVICES[c.service] || SERVICES.netflix;
                return (
                  <div className="hist-row" key={c.id}>
                    <span className="svc-pill" style={{ background: service.tint, color: service.color }}>{service.label}</span>
                    <strong>{c.name}</strong>
                    <span className="small">{c.email || "no email"} · {c.phone || "no WhatsApp"} · {money(c.price, c.currency)}</span>
                    <span className={`status-pill st-${st.key}`} style={{ marginLeft: "auto" }}>{fmtDate(c.expiryDate)}</span>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => renew(c)}><IconRenew size={14} /> Renew</button>
                    <button type="button" className="icon-btn danger" onClick={() => removeClient(c)} aria-label={`Delete ${c.name}`} title="Delete client"><IconTrash size={15} /></button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── Platform (superadmin) ── */}
        {meRole === "superadmin" && (
          <>
            <section className="card card-pad" aria-label="Invite sellers">
              <h2 className="card-title">Give SubAlert to a seller (invite)</h2>
              <p className="card-sub">
                Create an invite code and send it to the subscription seller (e.g. on WhatsApp).
                They open the link, set their own password, and get their own private workspace —
                they only ever see their own clients. You keep full oversight below.
              </p>
              <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 14, alignItems: "flex-end" }}>
                <div className="field" style={{ flex: "1 1 220px" }}>
                  <label htmlFor="inv-hint">Seller email (optional — binds the invite to them)</label>
                  <input id="inv-hint" className="input" value={inviteHint} onChange={(e) => setInviteHint(e.target.value)} placeholder="seller@email.com" />
                </div>
                <div className="field" style={{ width: 120 }}>
                  <label htmlFor="inv-days">Valid days</label>
                  <input id="inv-days" type="number" min="1" max="30" className="input" value={inviteDays} onChange={(e) => setInviteDays(e.target.value)} />
                </div>
                <button type="button" className="btn btn-primary" onClick={createInvite} disabled={busy === "invite"}>{busy === "invite" ? "Creating…" : "Create invite"}</button>
              </div>
              {inviteResult && (
                <div className="banner banner-blue" style={{ marginTop: 14, marginBottom: 0 }}>
                  <div>
                    <strong>Invite ready — share this now (shown once):</strong>
                    <br />Code: <strong>{inviteResult.code}</strong>
                    <br />Link: {typeof window !== "undefined" ? window.location.origin : ""}/signup?invite={inviteResult.code}
                    <br /><span className="small">Expires {fmtDate(String(inviteResult.expiresAt).slice(0, 10))}. The seller sets their own password — you never know it.</span>
                  </div>
                </div>
              )}
              {invites.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  {invites.slice(0, 8).map((inv) => (
                    <div className="kv" key={inv.id}>
                      <span className="k">{inv.emailHint || "Any email"} · expires {fmtDate(String(inv.expiresAt).slice(0, 10))}</span>
                      <span className="v" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <span className={`status-pill ${inv.status === "active" ? "st-active" : inv.status === "used" ? "st-expiring" : "st-expired"}`}>{inv.status}</span>
                        {inv.status === "active" && <button type="button" className="btn btn-ghost btn-sm" onClick={() => revokeInvite(inv.id)}>Revoke</button>}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card" aria-label="Users and workspaces">
              <div className="card-pad" style={{ paddingBottom: 6 }}>
                <h2 className="card-title">Sellers &amp; workspaces (your platform)</h2>
                <p className="card-sub">You are the main superadmin. Suspend, extend, reset passwords, or delete any seller account. Suspended sellers are blocked at sign-in and skipped by the daily cron.</p>
              </div>
              {platformUsers.length === 0 ? (
                <p className="card-sub" style={{ padding: "6px 20px 18px" }}>No users yet.</p>
              ) : (
                <div>
                  {platformUsers.map((u) => (
                    <div className="hist-row" key={u.id}>
                      <span className="svc-pill" style={u.role === "superadmin" ? { background: "var(--brand-tint)", color: "var(--brand-dark)" } : { background: "#eef1f6", color: "var(--ink-2)" }}>{u.role === "superadmin" ? "SUPERADMIN (you)" : "Seller"}</span>
                      <div style={{ minWidth: 0 }}>
                        <strong>{u.email}</strong>
                        <div className="small">{u.business || u.workspaceName || "—"} · {u.counts?.clients ?? 0} clients · {u.counts?.accounts ?? 0} accounts{u.plan?.endsAt ? ` · plan to ${fmtDate(String(u.plan.endsAt).slice(0, 10))}` : ""}</div>
                      </div>
                      <span className={`status-pill ${u.status === "active" ? "st-active" : "st-expired"}`} style={{ marginLeft: "auto" }}>{u.status}</span>
                      {u.email !== meEmail && (
                        <span style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => extendPlan(u)}>Extend 365d</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUserStatus(u)}>{u.status === "active" ? "Suspend" : "Reactivate"}</button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => resetUserPassword(u)}>Reset password</button>
                          <button type="button" className="icon-btn danger" onClick={() => deletePlatformUser(u)} aria-label={`Delete ${u.email}`} title="Delete user + workspace"><IconTrash size={15} /></button>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card card-pad" aria-label="Workspace oversight">
              <h2 className="card-title">Workspace oversight (superadmin)</h2>
              <p className="card-sub">Look inside any seller's workspace and fix things directly — renewals/deletions here apply to their database immediately. Sellers cannot do this to you or each other.</p>
              <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 14, alignItems: "flex-end" }}>
                <div className="field" style={{ flex: "1 1 260px" }}>
                  <label htmlFor="ws-select">Workspace</label>
                  <select id="ws-select" className="input" value={selectedWs} onChange={(e) => setSelectedWs(e.target.value)}>
                    <option value="">Select a workspace…</option>
                    {[...new Map(platformUsers.filter((u) => u.workspaceId).map((u) => [u.workspaceId, u])).values()].map((u) => (
                      <option key={u.workspaceId} value={u.workspaceId}>{u.business || u.workspaceName || u.workspaceId?.slice(0, 8)} — {u.email}</option>
                    ))}
                  </select>
                </div>
                <button type="button" className="btn btn-primary" disabled={!selectedWs || busy === "wsload"} onClick={() => loadWorkspaceClients(selectedWs)}>{busy === "wsload" ? "Loading…" : "Load clients"}</button>
              </div>
              {wsClients.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <p className="small" style={{ marginBottom: 6 }}>Clients in “{wsName || selectedWs}” ({wsClients.length})</p>
                  {wsClients.map((c) => (
                    <div className="hist-row" key={c.id} style={{ paddingLeft: 0, paddingRight: 0 }}>
                      <span className="svc-pill" style={{ background: (SERVICES[c.service] || SERVICES.netflix).tint, color: (SERVICES[c.service] || SERVICES.netflix).color }}>{(SERVICES[c.service] || SERVICES.netflix).label}</span>
                      <strong>{c.name}</strong>
                      <span className="small">{c.email || "no email"} · {c.phone || "no WhatsApp"} · ends {fmtDate(c.expiryDate)}</span>
                      <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => wsClientAction(c, "renew")}><IconRenew size={14} /> Renew</button>
                        <button type="button" className="icon-btn danger" onClick={() => wsClientAction(c, "delete")} aria-label={`Delete ${c.name}`} title="Delete client"><IconTrash size={15} /></button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* ── Admin session ── */}
        <section className="card card-pad" aria-label="Admin session">
          <h2 className="card-title">Admin session &amp; password</h2>
          <p className="card-sub">You are signed in as</p>
          <div className="kv" style={{ marginTop: 8 }}>
            <span className="k">Admin email</span>
            <span className="v">{meEmail || "—"}</span>
          </div>
          <div className="kv">
            <span className="k">Session</span>
            <span className="v">HttpOnly cookie · 30 days on this device</span>
          </div>
          <form onSubmit={changePassword} className="form-grid" style={{ marginTop: 16, maxWidth: 640 }}>
            <div className="field">
              <label htmlFor="pw-current">Current password</label>
              <input id="pw-current" type="password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" required />
            </div>
            <div className="field">
              <label htmlFor="pw-next">New password (10+ chars)</label>
              <input id="pw-next" type="password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" required />
            </div>
            <div className="field">
              <label htmlFor="pw-confirm">Confirm new password</label>
              <input id="pw-confirm" type="password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" required />
            </div>
            <div className="field" style={{ justifyContent: "flex-end" }}>
              <button type="submit" className="btn btn-primary" disabled={busy === "pw"}>{busy === "pw" ? "Changing…" : "Change password"}</button>
            </div>
          </form>
          <p className="hint" style={{ marginTop: 10 }}>Locked out one day? Recovery procedure: docs/ADMIN-RESUME.md → Recovery (Supabase SQL Editor). Never share this password.</p>
        </section>

        {/* ── Danger zone ── */}
        <section className="card card-pad" style={{ borderColor: "#f3c2c2" }} aria-label="Danger zone">
          <h2 className="card-title" style={{ color: "var(--red)", display: "flex", gap: 9, alignItems: "center" }}><IconAlert size={19} /> Danger zone</h2>
          <p className="card-sub">Owner-only destructive actions. Export a full backup first.</p>
          <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 16 }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={removeDemo} disabled={demoCount === 0}>Delete demo data only</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearHistory} disabled={totalNotifications === 0}>Clear notification history</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={wipeDb} disabled={busy === "wipe"}>
              <IconTrash size={15} /> {busy === "wipe" ? "Wiping…" : "Wipe database"}
            </button>
            <Link href="/settings" className="btn btn-danger btn-sm">Wipe this device…</Link>
          </div>
        </section>
      </div>

      {toast && <div className="toast" role="status"><IconCheck size={17} /> {toast}</div>}
    </Shell>
  );
}
