// ── Server-side notification senders (shared by API routes + cron) ─────
// Email: Resend. WhatsApp: Meta Cloud API. Both activate only when their
// env keys exist; otherwise they report mode "demo"/"link" so callers can
// fall back gracefully. Keys are read here on the server only.

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}
export function whatsappConfigured() {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
}

export async function sendEmail({ to, subject, text }) {
  if (!to || !String(to).includes("@")) return { ok: false, mode: "error", message: "A valid recipient email is required" };
  if (!emailConfigured()) return { ok: false, mode: "demo", message: "Email provider not connected (RESEND_API_KEY / EMAIL_FROM missing)." };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject: subject || "(no subject)", text: text || "" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, mode: "error", message: data.message || `Resend error (${res.status})` };
  return { ok: true, mode: "resend", id: data.id || null };
}

export async function sendWhatsApp({ to, message }) {
  const digits = String(to || "").replace(/\D/g, "");
  if (!digits) return { ok: false, mode: "error", message: "A WhatsApp number is required" };
  if (!message) return { ok: false, mode: "error", message: "Message text is required" };
  if (!whatsappConfigured()) return { ok: false, mode: "link", message: "WhatsApp Cloud API not connected (WHATSAPP_TOKEN / WHATSAPP_PHONE_ID missing)." };
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to: digits, type: "text", text: { body: String(message) } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, mode: "error", message: data?.error?.message || `Meta API error (${res.status})` };
  return { ok: true, mode: "meta", id: data?.messages?.[0]?.id || null };
}
