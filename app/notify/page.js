"use client";
// Notification center: today's queue, bulk sending, message templates
// (English / Kreyòl with live preview), automation switches, channel
// connection status and the full send history.
import { useEffect, useMemo, useState } from "react";
import Shell from "@/components/Shell";
import NotifyButtons, { sendEmailViaApi, sendWhatsAppViaApi } from "@/components/NotifyButtons";
import { IconChat, IconMail, IconCheck, IconSend, IconBell, IconTrash } from "@/components/Icons";
import {
  KEYS, DEFAULT_SETTINGS, useLocalState, defaultTemplates, logNotification, allNotifications,
} from "@/lib/store";
import {
  SERVICES, statusOf, countdownLabel, pickTemplates, dueReason, fmtDate,
  money, DEFAULT_TEMPLATES,
} from "@/lib/utils";

const AUTO_ROWS = [
  { key: "before3", title: "Reminder 3 days before expiry", sub: "WhatsApp + email when a subscription has 3 days left." },
  { key: "onExpiry", title: "Expiry-day notice", sub: "Tell the client their subscription ends today / just expired." },
  { key: "after1", title: "Follow-up 1 day after expiry", sub: "A gentle nudge the day after it expired." },
  { key: "after3", title: "Final follow-up 3 days after expiry", sub: "Last reminder before you free the profile." },
  { key: "digest", title: "Morning digest to me", sub: "One daily summary of who to contact (email to you + this page)." },
];

export default function NotifyPage() {
  const [clients, setClients] = useLocalState(KEYS.clients, []);
  const [accounts] = useLocalState(KEYS.accounts, []);
  const [settings, setSettings] = useLocalState(KEYS.settings, DEFAULT_SETTINGS);
  const [templates, setTemplates] = useLocalState(KEYS.templates, defaultTemplates());
  const [channels, setChannels] = useState({ email: false, whatsapp: false });
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState("");
  const [previewId, setPreviewId] = useState("");

  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 3800); };

  useEffect(() => {
    fetch("/api/notify/status")
      .then((r) => r.json())
      .then(setChannels)
      .catch(() => setChannels({ email: false, whatsapp: false }));
  }, []);

  const lang = settings?.lang === "kr" ? "kr" : "en";
  const t = (templates && templates[lang]) || DEFAULT_TEMPLATES[lang];

  const due = useMemo(
    () => clients.filter((c) => dueReason(c)).sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)),
    [clients]
  );

  const history = useMemo(() => allNotifications(clients), [clients]);

  const previewClient =
    clients.find((c) => c.id === previewId) || due[0] || clients[0] || null;
  const previewMsgs = previewClient ? pickTemplates(previewClient, settings, templates) : null;

  const onLog = (id) => (entry) => setClients((cs) => logNotification(cs, id, entry));

  const setLangTemplate = (field, value) =>
    setTemplates((prev) => ({
      ...(prev || defaultTemplates()),
      [lang]: { ...((prev || defaultTemplates())[lang] || DEFAULT_TEMPLATES[lang]), [field]: value },
    }));

  const setLang = (l) => setSettings((s) => ({ ...s, lang: l }));
  const toggleAuto = (key, v) =>
    setSettings((s) => ({ ...s, auto: { ...DEFAULT_SETTINGS.auto, ...(s?.auto || {}), [key]: v } }));

  const resetTemplates = () => {
    if (!confirm(`Reset the ${lang === "kr" ? "Kreyòl" : "English"} templates to the defaults?`)) return;
    setTemplates((prev) => ({ ...(prev || defaultTemplates()), [lang]: { ...DEFAULT_TEMPLATES[lang] } }));
    say("Templates reset to defaults.");
  };

  // ── Bulk actions ────────────────────────────────────────────────────
  const emailAll = async () => {
    const targets = due.filter((c) => c.email);
    if (!targets.length) return say("Nobody in today's queue has an email address.");
    setBusy("email-all");
    let sent = 0;
    for (const c of targets) {
      const msgs = pickTemplates(c, settings, templates);
      try {
        const r = await sendEmailViaApi({ to: c.email, subject: msgs.emailSubject, text: msgs.emailBody });
        if (r?.ok) {
          sent++;
          setClients((cs) => logNotification(cs, c.id, { channel: "Email", mode: "Email API (Resend)", variant: msgs.variant }));
        } else if (sent === 0 && r?.mode === "demo") {
          setBusy("");
          return say("Email provider not connected yet — add a free Resend key on Vercel (see below), or send one-by-one via the mail app button.");
        } else {
          setBusy("");
          return say(r?.message || "Email sending failed. Check the connection card below.");
        }
      } catch {
        setBusy("");
        return say("Could not reach the email service. Try again in a moment.");
      }
    }
    setBusy("");
    say(`${sent} renewal email${sent === 1 ? "" : "s"} sent.`);
  };

  const whatsappAll = async () => {
    const targets = due.filter((c) => c.phone);
    if (!targets.length) return say("Nobody in today's queue has a WhatsApp number.");
    setBusy("wa-all");
    let sent = 0;
    for (const c of targets) {
      const msgs = pickTemplates(c, settings, templates);
      try {
        const r = await sendWhatsAppViaApi({ to: c.phone, message: msgs.whatsapp });
        if (r?.ok) {
          sent++;
          setClients((cs) => logNotification(cs, c.id, { channel: "WhatsApp", mode: "WhatsApp Cloud API", variant: msgs.variant }));
        } else if (sent === 0 && r?.mode === "link") {
          setBusy("");
          return say("Automatic WhatsApp sending isn't connected yet — use the green 1-click button on each client (no setup needed), or connect the WhatsApp Cloud API (see below).");
        } else {
          setBusy("");
          return say(r?.message || "WhatsApp sending failed. Check the connection card below.");
        }
      } catch {
        setBusy("");
        return say("Could not reach WhatsApp. Try again in a moment.");
      }
    }
    setBusy("");
    say(`${sent} WhatsApp message${sent === 1 ? "" : "s"} sent automatically.`);
  };

  const clearHistory = () => {
    if (!confirm("Clear the whole notification history for every client?")) return;
    setClients((cs) => cs.map((c) => ({ ...c, notifications: [] })));
    say("Notification history cleared.");
  };

  const supplierDue = (accounts || []).filter((a) => {
    const today = new Date().toISOString().slice(0, 10);
    const plus3 = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    return a.renewsOn >= today && a.renewsOn <= plus3;
  });

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Notification center</h1>
          <p className="page-sub">Everyone who needs a WhatsApp or email reminder today — and the messages they&apos;ll receive.</p>
        </div>
      </div>

      {/* ── Connection status ── */}
      <div className="grid-2" style={{ marginBottom: 18 }}>
        <section className="card card-pad conn-card" aria-label="WhatsApp channel status">
          <span className="conn-dot" style={{ background: channels.whatsapp ? "var(--green)" : "#f59e0b" }} />
          <div>
            <h2 className="card-title" style={{ display: "flex", gap: 8, alignItems: "center" }}><IconChat size={18} /> WhatsApp</h2>
            <p className="card-sub" style={{ marginTop: 4 }}>
              {channels.whatsapp
                ? "Cloud API connected — automatic sending is available for the whole queue."
                : "1-click wa.me sending works right now, no setup. For fully automatic sending, add WHATSAPP_TOKEN + WHATSAPP_PHONE_ID on Vercel (Meta WhatsApp Cloud API — see README)."}
            </p>
          </div>
        </section>
        <section className="card card-pad conn-card" aria-label="Email channel status">
          <span className="conn-dot" style={{ background: channels.email ? "var(--green)" : "#f59e0b" }} />
          <div>
            <h2 className="card-title" style={{ display: "flex", gap: 8, alignItems: "center" }}><IconMail size={18} /> Email</h2>
            <p className="card-sub" style={{ marginTop: 4 }}>
              {channels.email
                ? "Resend connected — expiry emails are sent automatically from SubAlert."
                : "The Email button opens your mail app with the message ready. For automatic sending, add RESEND_API_KEY + EMAIL_FROM on Vercel (free tier: 3,000 emails/month)."}
            </p>
          </div>
        </section>
      </div>

      {/* ── Today's queue ── */}
      <section className="card card-pad stack" style={{ gap: 0, marginBottom: 18 }} aria-label="Today's reminder queue">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
          <div>
            <h2 className="card-title">Today&apos;s queue</h2>
            <p className="card-sub">
              {due.length === 0
                ? "Nobody is due a reminder today."
                : `${due.length} client${due.length === 1 ? "" : "s"} ${due.length === 1 ? "needs" : "need"} a reminder — expired, expiring today or within 3 days.`}
            </p>
          </div>
          {due.length > 0 && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-wa btn-sm" onClick={whatsappAll} disabled={busy === "wa-all"}>
                <IconSend size={15} /> {busy === "wa-all" ? "Sending…" : channels.whatsapp ? "Send all on WhatsApp" : "Auto-send WhatsApp"}
              </button>
              <button type="button" className="btn btn-email btn-sm" onClick={emailAll} disabled={busy === "email-all"}>
                <IconMail size={15} /> {busy === "email-all" ? "Sending…" : "Send all by email"}
              </button>
            </div>
          )}
        </div>

        {due.length === 0 ? (
          <div className="empty" style={{ padding: "28px 10px 8px" }}>
            <IconBell size={30} />
            <h3 style={{ marginTop: 8 }}>All clear</h3>
            <p>No expired or soon-to-expire clients right now. SubAlert will surface them here the moment they&apos;re due.</p>
          </div>
        ) : (
          <div style={{ marginTop: 10 }}>
            {due.map((c) => {
              const st = statusOf(c);
              const service = SERVICES[c.service] || SERVICES.netflix;
              return (
                <div className="queue-row" key={c.id}>
                  <div className="row-main">
                    <p className="row-name">
                      <span className="svc-pill" style={{ background: service.tint, color: service.color }}>{service.label}</span>
                      {c.name}
                    </p>
                    <p className="row-meta">
                      {dueReason(c)} · ends {fmtDate(c.expiryDate)} · {money(c.price, c.currency)}
                    </p>
                  </div>
                  <span className={`status-pill st-${st.key}`}>{countdownLabel(c)}</span>
                  <NotifyButtons client={c} settings={settings} templates={templates} onLog={onLog(c.id)} showLabels />
                </div>
              );
            })}
          </div>
        )}

        {supplierDue.length > 0 && (
          <p className="small" style={{ marginTop: 14 }}>
            Also due: {supplierDue.map((a) => `${a.label} (renews ${fmtDate(a.renewsOn)})`).join(", ")} — see My accounts.
          </p>
        )}
      </section>

      <div className="grid-2">
        {/* ── Automation ── */}
        <section className="card card-pad" aria-label="Automation settings">
          <h2 className="card-title">Automatic reminders</h2>
          <p className="card-sub">Which moments trigger a message. 1-click sending always works; automatic sending switches on when you connect Resend / WhatsApp Cloud API (see README).</p>
          <div style={{ marginTop: 6 }}>
            {AUTO_ROWS.map((row) => (
              <div className="switch-row" key={row.key}>
                <div>
                  <p className="t">{row.title}</p>
                  <p className="s">{row.sub}</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={Boolean(settings?.auto?.[row.key] ?? DEFAULT_SETTINGS.auto[row.key])}
                    onChange={(e) => toggleAuto(row.key, e.target.checked)}
                    aria-label={row.title}
                  />
                  <span className="track" />
                </label>
              </div>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            Language: <button type="button" className="chip" style={{ padding: "3px 10px" }} onClick={() => setLang(lang === "en" ? "kr" : "en")}>
              {lang === "kr" ? "Kreyòl — tap for English" : "English — tap for Kreyòl"}
            </button>
          </p>
        </section>

        {/* ── Templates ── */}
        <section className="card card-pad" aria-label="Message templates">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
            <div>
              <h2 className="card-title">Message templates</h2>
              <p className="card-sub">Saved automatically as you type.</p>
            </div>
            <div className="chip-row">
              <button type="button" className={`chip${lang === "en" ? " active" : ""}`} onClick={() => setLang("en")}>English</button>
              <button type="button" className={`chip${lang === "kr" ? " active" : ""}`} onClick={() => setLang("kr")}>Kreyòl</button>
            </div>
          </div>

          <div className="stack" style={{ gap: 13, marginTop: 16 }}>
            <div className="field">
              <label htmlFor="tpl-wa-before">WhatsApp — before expiry</label>
              <textarea id="tpl-wa-before" className="input textarea" rows="3" value={t.whatsapp_before} onChange={(e) => setLangTemplate("whatsapp_before", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="tpl-wa-expired">WhatsApp — subscription expired</label>
              <textarea id="tpl-wa-expired" className="input textarea" rows="3" value={t.whatsapp_expired} onChange={(e) => setLangTemplate("whatsapp_expired", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="tpl-em-before-s">Email subject — before expiry</label>
              <input id="tpl-em-before-s" className="input" value={t.email_before_subject} onChange={(e) => setLangTemplate("email_before_subject", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="tpl-em-before-b">Email body — before expiry</label>
              <textarea id="tpl-em-before-b" className="input textarea" rows="4" value={t.email_before_body} onChange={(e) => setLangTemplate("email_before_body", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="tpl-em-expired-s">Email subject — subscription expired</label>
              <input id="tpl-em-expired-s" className="input" value={t.email_expired_subject} onChange={(e) => setLangTemplate("email_expired_subject", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="tpl-em-expired-b">Email body — subscription expired</label>
              <textarea id="tpl-em-expired-b" className="input textarea" rows="4" value={t.email_expired_body} onChange={(e) => setLangTemplate("email_expired_body", e.target.value)} />
            </div>
          </div>

          <p className="small token-hint" style={{ marginTop: 13 }}>
            Tokens: <code>{"{name}"}</code> <code>{"{service}"}</code> <code>{"{expiry}"}</code> <code>{"{price}"}</code> <code>{"{daysLeft}"}</code> <code>{"{plan}"}</code> <code>{"{business}"}</code>
          </p>
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={resetTemplates}>Reset to defaults</button>
        </section>
      </div>

      {/* ── Live preview ── */}
      <section className="card card-pad" style={{ marginTop: 18 }} aria-label="Message preview">
        <h2 className="card-title">Live preview</h2>
        <p className="card-sub">Exactly what the selected client receives, filled with their details.</p>
        {previewClient && previewMsgs ? (
          <>
            <div className="field" style={{ maxWidth: 360, margin: "14px 0 16px" }}>
              <label htmlFor="preview-client">Preview for</label>
              <select id="preview-client" className="input" value={previewClient.id} onChange={(e) => setPreviewId(e.target.value)}>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name} — {SERVICES[c.service]?.label}</option>)}
              </select>
            </div>
            <div className="grid-2">
              <div>
                <p className="small" style={{ marginBottom: 8, fontWeight: 700 }}>WHATSAPP</p>
                <div className="wa-bubble">{previewMsgs.whatsapp}</div>
              </div>
              <div>
                <p className="small" style={{ marginBottom: 8, fontWeight: 700 }}>EMAIL</p>
                <div className="card" style={{ padding: 16, boxShadow: "none" }}>
                  <p style={{ fontWeight: 750, marginBottom: 8 }}>{previewMsgs.emailSubject}</p>
                  <p className="email-preview">{previewMsgs.emailBody}</p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <p className="card-sub" style={{ marginTop: 10 }}>Add a client to preview messages.</p>
        )}
      </section>

      {/* ── History ── */}
      <section className="card" style={{ marginTop: 18 }} aria-label="Notification history">
        <div className="card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, paddingBottom: 8 }}>
          <div>
            <h2 className="card-title">Send history</h2>
            <p className="card-sub">{history.length} notification{history.length === 1 ? "" : "s"} sent from this device.</p>
          </div>
          {history.length > 0 && (
            <button type="button" className="btn btn-danger btn-sm" onClick={clearHistory}><IconTrash size={15} /> Clear history</button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="card-sub" style={{ padding: "0 20px 20px" }}>Nothing sent yet — tap WhatsApp or Email on any client in today&apos;s queue.</p>
        ) : (
          <div>
            {history.slice(0, 30).map((n) => (
              <div className="hist-row" key={n.id}>
                <span className="svc-pill" style={{ background: (SERVICES[n.service] || SERVICES.netflix).tint, color: (SERVICES[n.service] || SERVICES.netflix).color }}>
                  {(SERVICES[n.service] || SERVICES.netflix).label}
                </span>
                <strong>{n.clientName}</strong>
                <span>{n.channel} · {n.mode}</span>
                <span className="small">{n.variant === "expired" ? "Expired notice" : "Before-expiry reminder"}</span>
                <span className="small" style={{ marginLeft: "auto" }}>
                  {new Date(n.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {toast && <div className="toast" role="status"><IconCheck size={17} /> {toast}</div>}
    </Shell>
  );
}
