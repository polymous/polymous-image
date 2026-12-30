"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import Shell from "@/components/Shell";
import ClientForm from "@/components/ClientForm";
import NotifyButtons from "@/components/NotifyButtons";
import { IconPlus, IconRenew, IconAlert, IconSend, IconCheck } from "@/components/Icons";
import {
  KEYS, DEFAULT_SETTINGS, useLocalState, defaultTemplates,
  logNotification, allNotifications,
} from "@/lib/store";
import {
  SERVICES, statusOf, countdownLabel, fmtDate, money,
  renewedExpiry, todayISO, uid, dueReason,
} from "@/lib/utils";

export default function DashboardPage() {
  const [clients, setClients] = useLocalState(KEYS.clients, []);
  const [accounts] = useLocalState(KEYS.accounts, []);
  const [settings] = useLocalState(KEYS.settings, DEFAULT_SETTINGS);
  const [templates] = useLocalState(KEYS.templates, defaultTemplates());
  const [showForm, setShowForm] = useState(false);
  const [toast, setToast] = useState("");

  const say = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  };

  const stats = useMemo(() => {
    const s = { total: clients.length, active: 0, expiring: 0, expired: 0 };
    for (const c of clients) s[statusOf(c).key]++;
    return s;
  }, [clients]);

  const attention = useMemo(
    () => clients.filter((c) => statusOf(c).key !== "active").sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)),
    [clients]
  );

  const svcCounts = useMemo(() => {
    const out = { netflix: 0, disney: 0, prime: 0 };
    for (const c of clients) if (out[c.service] !== undefined) out[c.service]++;
    return out;
  }, [clients]);

  const supplierDue = useMemo(
    () => (accounts || []).filter((a) => a.renewsOn <= todayISOPlus3()).length,
    [accounts]
  );
  function todayISOPlus3() {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  }

  const recent = useMemo(() => allNotifications(clients).slice(0, 5), [clients]);
  const hasDemo = clients.some((c) => c.demo);

  const renew = (client) => {
    const wasExpired = statusOf(client).key === "expired";
    const newExpiry = renewedExpiry(client, 30);
    setClients((cs) =>
      cs.map((c) =>
        c.id === client.id
          ? { ...c, startDate: wasExpired ? todayISO() : c.expiryDate, expiryDate: newExpiry }
          : c
      )
    );
    say(`${client.name} renewed — ${SERVICES[client.service].label} now ends ${fmtDate(newExpiry)}.`);
  };

  const addClient = (data) => {
    setClients((cs) => [{ ...data, id: uid(), notifications: [] }, ...cs]);
    setShowForm(false);
    say(`${data.name} added.`);
  };

  const removeDemo = () => {
    setClients((cs) => cs.filter((c) => !c.demo));
    say("Demo clients removed. Your list is clean.");
  };

  const onLog = (clientId) => (entry) => setClients((cs) => logNotification(cs, clientId, entry));

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Good day{settings?.business ? `, ${settings.business}` : ""}</h1>
          <p className="page-sub">
            {stats.expiring + stats.expired === 0
              ? "Nothing needs attention today. Nice and quiet."
              : `${stats.expired} expired and ${stats.expiring} ending soon — here's your morning list.`}
          </p>
        </div>
        <div className="head-actions">
          <Link href="/notify" className="btn btn-ghost"><IconSend size={17} /> Notification center</Link>
          <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}><IconPlus size={17} /> Add client</button>
        </div>
      </div>

      {hasDemo && (
        <div className="banner banner-amber" role="status">
          <IconAlert size={18} />
          <div style={{ flex: 1 }}>
            <strong>Sample data is loaded</strong> so you can see expirations and reminders right away.
            Delete the demo clients anytime — your real clients will stay.
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={removeDemo}>Remove demo clients</button>
        </div>
      )}

      <div className="grid-stats">
        <div className="stat"><p className="stat-label">Total clients</p><p className="stat-value">{stats.total}</p><p className="stat-note">across all services</p></div>
        <div className="stat"><p className="stat-label">Active</p><p className="stat-value c-green">{stats.active}</p><p className="stat-note">more than 3 days left</p></div>
        <div className="stat"><p className="stat-label">Ending ≤ 3 days</p><p className="stat-value c-amber">{stats.expiring}</p><p className="stat-note">remind them today</p></div>
        <div className="stat"><p className="stat-label">Expired</p><p className="stat-value c-red">{stats.expired}</p><p className="stat-note">waiting on renewal</p></div>
      </div>

      <div className="grid-2">
        <section className="card card-pad" aria-label="Needs attention">
          <h2 className="card-title">Needs attention today</h2>
          <p className="card-sub">Expired or ending within 3 days — notify or renew.</p>
          {attention.length === 0 ? (
            <div className="empty" style={{ padding: "30px 10px" }}>
              <h3>All clear</h3>
              <p>No client is expired or about to expire.</p>
              <Link href="/clients" className="btn btn-ghost btn-sm">View all clients</Link>
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              {attention.slice(0, 6).map((c) => {
                const st = statusOf(c);
                return (
                  <div className="queue-row" key={c.id}>
                    <div className="row-main">
                      <p className="row-name">
                        {c.name} {c.demo && <span className="demo-tag">DEMO</span>}
                      </p>
                      <p className="row-meta">
                        {dueReason(c)} · {SERVICES[c.service].label} · {money(c.price, c.currency)}
                      </p>
                    </div>
                    <span className={`status-pill st-${st.key}`}>{countdownLabel(c)}</span>
                    <NotifyButtons client={c} settings={settings} templates={templates} onLog={onLog(c.id)} />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => renew(c)} title="Renew for 30 days">
                      <IconRenew size={15} /> Renew
                    </button>
                  </div>
                );
              })}
              {attention.length > 6 && (
                <p style={{ marginTop: 12 }}><Link href="/notify" className="btn btn-ghost btn-sm">See all {attention.length} in Notification center</Link></p>
              )}
            </div>
          )}
        </section>

        <div className="stack" style={{ gap: 18 }}>
          <section className="card card-pad" aria-label="Clients by service">
            <h2 className="card-title">Clients by service</h2>
            <div style={{ marginTop: 10 }}>
              {Object.values(SERVICES).map((s) => {
                const n = svcCounts[s.id] || 0;
                const pct = stats.total ? Math.round((n / stats.total) * 100) : 0;
                return (
                  <div className="bar-row" key={s.id}>
                    <span className="bl" style={{ color: s.color }}>{s.label}</span>
                    <span className="bar-track"><span className="bar-fill" style={{ display: "block", width: `${pct}%`, background: s.color }} /></span>
                    <span className="bv">{n}</span>
                  </div>
                );
              })}
            </div>
            <div className="kv" style={{ marginTop: 12 }}>
              <span className="k">Your supplier accounts due ≤ 3 days</span>
              <span className="v">{supplierDue}</span>
            </div>
            <div className="kv">
              <span className="k">Message language</span>
              <span className="v">{settings?.lang === "kr" ? "Kreyòl" : "English"}</span>
            </div>
            <p style={{ marginTop: 12 }}><Link href="/accounts" className="btn btn-ghost btn-sm">View my accounts</Link></p>
          </section>

          <section className="card card-pad" aria-label="Recent notifications">
            <h2 className="card-title">Recent notifications</h2>
            {recent.length === 0 ? (
              <p className="card-sub" style={{ marginTop: 8 }}>Nothing sent yet. Reminders you send appear here and in each client&apos;s history.</p>
            ) : (
              <div style={{ marginTop: 6 }}>
                {recent.map((n) => (
                  <div className="kv" key={n.id}>
                    <span className="k">{n.clientName} · {n.channel} · {n.mode}</span>
                    <span className="v">{new Date(n.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {showForm && (
        <ClientForm initial={null} settings={settings} onClose={() => setShowForm(false)} onSave={addClient} />
      )}
      {toast && <div className="toast" role="status"><IconCheck size={17} /> {toast}</div>}
    </Shell>
  );
}
