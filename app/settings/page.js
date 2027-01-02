"use client";
// Settings: business profile, defaults, plan, and data safety tools
// (export / import / demo cleanup / wipe). Changes save automatically.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Shell from "@/components/Shell";
import { IconCheck, IconDownload, IconUpload, IconTrash, IconGear } from "@/components/Icons";
import {
  KEYS, DEFAULT_SETTINGS, useLocalState, defaultTemplates,
  seedClients, seedAccounts, getUser, endSession,
} from "@/lib/store";
import { SERVICES, CURRENCIES, clientsToCSV, downloadFile, fmtDate } from "@/lib/utils";

export default function SettingsPage() {
  const router = useRouter();
  const [clients, setClients] = useLocalState(KEYS.clients, []);
  const [accounts, setAccounts] = useLocalState(KEYS.accounts, []);
  const [settings, setSettings] = useLocalState(KEYS.settings, DEFAULT_SETTINGS);
  const [templates, setTemplates] = useLocalState(KEYS.templates, defaultTemplates());
  const [user, setUser] = useState(null);
  const [toast, setToast] = useState("");
  const fileRef = useRef(null);

  useEffect(() => setUser(getUser()), []);
  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 3400); };

  const trialStart = user?.trialStart ? new Date(user.trialStart) : null;
  const trialDaysLeft = trialStart
    ? Math.max(0, 7 - Math.floor((Date.now() - trialStart.getTime()) / 86400000))
    : 7;

  const upd = (patch) => setSettings((s) => ({ ...DEFAULT_SETTINGS, ...s, ...patch }));
  const updPrice = (svc, v) =>
    setSettings((s) => ({ ...s, prices: { ...DEFAULT_SETTINGS.prices, ...(s?.prices || {}), [svc]: Number(v) || 0 } }));

  const logout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    endSession();
    router.push("/login");
  };

  // ── Data tools ──────────────────────────────────────────────────────
  const exportBackup = () => {
    const data = { app: "subalert", version: 1, exportedAt: new Date().toISOString(), clients, accounts, settings, templates };
    downloadFile("subalert-backup.json", JSON.stringify(data, null, 2), "application/json");
    say("Backup downloaded (JSON).");
  };

  const exportCSV = () => {
    downloadFile("subalert-clients.csv", clientsToCSV(clients), "text/csv");
    say("Clients CSV downloaded.");
  };

  const importBackup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.clients)) throw new Error("bad file");
      if (!confirm(`Import ${parsed.clients.length} clients${Array.isArray(parsed.accounts) ? ` and ${parsed.accounts.length} accounts` : ""}? This replaces your current data on this device.`)) return;
      setClients(parsed.clients);
      if (Array.isArray(parsed.accounts)) setAccounts(parsed.accounts);
      if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
      if (parsed.templates) setTemplates(parsed.templates);
      say("Backup imported successfully.");
    } catch {
      say("That file doesn't look like a SubAlert backup. Nothing was changed.");
    }
  };

  const restoreDemo = () => {
    if (!confirm("Add the sample demo clients and accounts back? Your real data stays — demos are just added alongside.")) return;
    setClients((cs) => [...cs.filter((c) => !c.demo), ...seedClients()]);
    setAccounts((cs) => [...cs.filter((a) => !a.demo), ...seedAccounts()]);
    say("Demo data restored.");
  };

  const removeDemo = () => {
    if (!confirm("Remove all DEMO clients and accounts? Your real data stays.")) return;
    setClients((cs) => cs.filter((c) => !c.demo));
    setAccounts((cs) => cs.filter((a) => !a.demo));
    say("Demo data removed.");
  };

  const wipeAll = () => {
    if (!confirm("Delete ALL clients, accounts, templates and settings on this device? This cannot be undone. (Export a backup first if unsure.)")) return;
    if (!confirm("Really wipe everything?")) return;
    setClients([]);
    setAccounts([]);
    setSettings({ ...DEFAULT_SETTINGS });
    setTemplates(defaultTemplates());
    say("Everything wiped. Fresh start.");
  };

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Your business, default prices and your data. Changes save automatically.</p>
        </div>
      </div>

      <div className="stack" style={{ maxWidth: 820 }}>
        {/* ── Business ── */}
        <section className="card card-pad" aria-label="Business settings">
          <h2 className="card-title">Business</h2>
          <p className="card-sub">Used in every WhatsApp and email reminder we write for you.</p>
          <div className="form-grid" style={{ marginTop: 16 }}>
            <div className="field">
              <label htmlFor="st-business">Business name</label>
              <input id="st-business" className="input" value={settings?.business || ""} onChange={(e) => upd({ business: e.target.value })} placeholder="My Streaming Shop" />
            </div>
            <div className="field">
              <label htmlFor="st-reply">Your WhatsApp (for replies)</label>
              <input id="st-reply" className="input" value={settings?.replyWhatsApp || ""} onChange={(e) => upd({ replyWhatsApp: e.target.value })} placeholder="+509 3456 0000" inputMode="tel" />
            </div>
            <div className="field">
              <label htmlFor="st-currency">Default currency</label>
              <select id="st-currency" className="input" value={settings?.currency || "HTG"} onChange={(e) => upd({ currency: e.target.value })}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="st-lang">Reminder message language</label>
              <select id="st-lang" className="input" value={settings?.lang || "en"} onChange={(e) => upd({ lang: e.target.value })}>
                <option value="en">English</option>
                <option value="kr">Kreyòl ayisyen</option>
              </select>
            </div>
          </div>

          <h3 style={{ fontSize: 15, margin: "20px 0 4px" }}>Default prices (prefilled for new clients)</h3>
          <div className="form-grid">
            {Object.values(SERVICES).map((s) => (
              <div className="field" key={s.id}>
                <label htmlFor={`st-price-${s.id}`} style={{ color: s.color }}>{s.label}</label>
                <input
                  id={`st-price-${s.id}`} type="number" min="0" step="any" className="input"
                  value={settings?.prices?.[s.id] ?? DEFAULT_SETTINGS.prices[s.id]}
                  onChange={(e) => updPrice(s.id, e.target.value)}
                />
              </div>
            ))}
          </div>
        </section>

        {/* ── Plan ── */}
        <section className="card card-pad" aria-label="Plan">
          <h2 className="card-title">Plan</h2>
          <div className="kv" style={{ marginTop: 10 }}>
            <span className="k">Current status</span>
            <span className="v">{trialDaysLeft > 0 ? `Free trial — ${trialDaysLeft} day${trialDaysLeft === 1 ? "" : "s"} left` : "Free trial ended"}</span>
          </div>
          <div className="kv">
            <span className="k">Trial started</span>
            <span className="v">{trialStart ? fmtDate(trialStart.toISOString().slice(0, 10)) : "—"}</span>
          </div>
          <div className="kv">
            <span className="k">After trial</span>
            <span className="v">$20 / year — everything included</span>
          </div>
          <p className="small" style={{ marginTop: 12 }}>
            Payments will be accepted in-app (MonCash, NatCash, Zelle, bank transfer or card).
            Until then this demo workspace is fully usable — your clients stay saved either way.
          </p>
          <button type="button" className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => say("Payments are coming soon — for now your trial workspace is fully open.")}>
            Upgrade to $20 / year
          </button>
        </section>

        {/* ── Account ── */}
        <section className="card card-pad" aria-label="Account">
          <h2 className="card-title">Account</h2>
          <div className="kv" style={{ marginTop: 10 }}>
            <span className="k">Signed in as</span>
            <span className="v">{user?.name ? `${user.name} · ` : ""}{user?.email || "—"}</span>
          </div>
          <div className="kv">
            <span className="k">Data location</span>
            <span className="v">This device (demo mode)</span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={logout}>Log out</button>
        </section>

        {/* ── Database & admin ── */}
        <section className="card card-pad" aria-label="Database and admin">
          <h2 className="card-title">Database &amp; admin control</h2>
          <p className="card-sub" style={{ marginBottom: 14 }}>
            Connect Supabase for a shared, backed-up database (cron reminders read from it),
            and manage everything from the Admin center — as workspace owner you keep full control.
          </p>
          <Link href="/admin" className="btn btn-primary btn-sm">Open Admin control</Link>
        </section>

        {/* ── Data ── */}
        <section className="card card-pad" aria-label="Data tools">
          <h2 className="card-title">Your data</h2>
          <p className="card-sub">Export a backup before switching devices — in this demo version, data lives in your browser.</p>
          <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 16 }}>
            <button type="button" className="btn btn-ghost" onClick={exportBackup}><IconDownload size={17} /> Backup (JSON)</button>
            <button type="button" className="btn btn-ghost" onClick={exportCSV}><IconDownload size={17} /> Clients (CSV)</button>
            <button type="button" className="btn btn-ghost" onClick={() => fileRef.current?.click()}><IconUpload size={17} /> Import backup</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={importBackup} />
          </div>

          <div style={{ display: "flex", gap: 9, flexWrap: "wrap", marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--line)" }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={restoreDemo}>Restore demo data</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={removeDemo}>Delete demo data only</button>
            <button type="button" className="btn btn-danger btn-sm" onClick={wipeAll}><IconTrash size={15} /> Wipe everything</button>
          </div>
          <p className="hint" style={{ marginTop: 12, display: "flex", gap: 6, alignItems: "center" }}>
            <IconGear size={14} /> {clients.length} clients · {accounts.length} accounts currently stored on this device.
          </p>
        </section>
      </div>

      {toast && <div className="toast" role="status"><IconCheck size={17} /> {toast}</div>}
    </Shell>
  );
}
