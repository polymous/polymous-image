"use client";
// WhatsApp (1-click wa.me, pre-filled message) + Email (Resend API when
// configured on the server, otherwise opens the seller's mail app).
// Every send is logged into the client's notification history via onLog.
import { useState } from "react";
import { mailtoLink, pickTemplates, whatsappLink } from "@/lib/utils";
import { IconChat, IconCheck, IconMail } from "./Icons";

/**
 * Direct API helpers (also used by the bulk "send all" actions).
 * Returns { ok, mode, message } from the server.
 */
export async function sendEmailViaApi({ to, subject, text }) {
  const res = await fetch("/api/notify/email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, subject, text }),
  });
  return res.json();
}

export async function sendWhatsAppViaApi({ to, message }) {
  const res = await fetch("/api/notify/whatsapp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ to, message }),
  });
  return res.json();
}

export default function NotifyButtons({ client, settings, templates, onLog, showLabels = false }) {
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState("");

  const msgs = pickTemplates(client, settings, templates);
  const wa = whatsappLink(client.phone, msgs.whatsapp);
  const mail = mailtoLink(client.email, msgs.emailSubject, msgs.emailBody);

  const flash = (key) => {
    setDone(key);
    setTimeout(() => setDone(""), 2500);
  };

  const handleWhatsApp = () => {
    if (!wa) return;
    onLog?.({ channel: "WhatsApp", mode: "wa.me 1-click", variant: msgs.variant });
    flash("wa");
  };

  const handleEmail = async () => {
    if (!client.email || busy) return;
    setBusy("email");
    let mode = "Mail app (mailto)";
    try {
      const r = await sendEmailViaApi({ to: client.email, subject: msgs.emailSubject, text: msgs.emailBody });
      if (r?.ok) mode = "Email API (Resend)";
      else if (r?.mode === "error") mode = "Mail app (mailto)";
    } catch {
      /* fall back to mailto below */
    }
    onLog?.({ channel: "Email", mode, variant: msgs.variant });
    if (mode.startsWith("Mail")) window.location.href = mail;
    setBusy("");
    flash("email");
  };

  return (
    <span className="notify-btns">
      {wa ? (
        <a
          className="btn btn-wa btn-sm"
          href={wa}
          target="_blank"
          rel="noreferrer"
          onClick={handleWhatsApp}
          title={showLabels ? undefined : `WhatsApp ${client.name}`}
        >
          {done === "wa" ? <IconCheck size={16} /> : <IconChat size={16} />}
          {showLabels && <span>{done === "wa" ? "Opened" : "WhatsApp"}</span>}
        </a>
      ) : (
        <button type="button" className="btn btn-wa btn-sm" disabled title="Add a WhatsApp number to enable this">
          <IconChat size={16} />{showLabels && <span>No WhatsApp</span>}
        </button>
      )}

      {client.email ? (
        <button
          type="button"
          className="btn btn-email btn-sm"
          onClick={handleEmail}
          disabled={busy === "email"}
          title={showLabels ? undefined : `Email ${client.name}`}
        >
          {done === "email" ? <IconCheck size={16} /> : <IconMail size={16} />}
          {showLabels && <span>{busy === "email" ? "Sending…" : done === "email" ? "Sent" : "Email"}</span>}
        </button>
      ) : (
        <button type="button" className="btn btn-email btn-sm" disabled title="Add an email to enable this">
          <IconMail size={16} />{showLabels && <span>No email</span>}
        </button>
      )}
    </span>
  );
}
