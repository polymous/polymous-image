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
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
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
    fetch("/api/auth/me").then((r) => r.json()).then((m) => { if (m.email) setMeEmail(m.email); }).catch(() => {});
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
