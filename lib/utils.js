// ── SubAlert core helpers ─────────────────────────────────────────────
// Pure functions only (safe on server + client): dates, status, money,
// WhatsApp deep links and notification message templates.

export const SERVICES = {
  netflix: { id: "netflix", label: "Netflix", short: "Netflix", color: "#E50914", tint: "#FDECEC" },
  disney:  { id: "disney",  label: "Disney+", short: "Disney+", color: "#1D4ED8", tint: "#E4EBFD" },
  prime:   { id: "prime",   label: "Prime Video", short: "Prime", color: "#0284C7", tint: "#E0F2FE" },
};

export const COUNTRIES = [
  { code: "HT", label: "Haiti" },
  { code: "DO", label: "Dominican Republic" },
  { code: "US", label: "United States" },
  { code: "CA", label: "Canada" },
  { code: "FR", label: "France" },
  { code: "OTHER", label: "Other" },
];

export const CURRENCIES = ["HTG", "DOP", "USD", "EUR"];

export function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}

// ── Dates ──────────────────────────────────────────────────────────────
export function toISODate(d) {
  const date = d instanceof Date ? d : new Date(d);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function offsetISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addDaysISO(iso, days) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Whole days from today until `iso` (negative = already past). */
export function daysLeft(iso) {
  if (!iso) return 9999;
  const a = new Date(todayISO() + "T12:00:00");
  const b = new Date(iso + "T12:00:00");
  return Math.round((b - a) / 86400000);
}

export function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Status of a subscription:
 *  expired  → expiry date is in the past
 *  expiring → expires today or within 3 days
 *  active   → more than 3 days left
 */
export function statusOf(client) {
  const d = daysLeft(client.expiryDate);
  if (d < 0) return { key: "expired", label: "Expired", days: d };
  if (d <= 3) return { key: "expiring", label: d === 0 ? "Expires today" : "Expiring soon", days: d };
  return { key: "active", label: "Active", days: d };
}

export function countdownLabel(client) {
  const d = daysLeft(client.expiryDate);
  if (d < 0) return d === -1 ? "Expired yesterday" : `Expired ${-d} days ago`;
  if (d === 0) return "Expires today";
  if (d === 1) return "1 day left";
  return `${d} days left`;
}

/** Next expiry after a renewal: from the old expiry if still valid, else from today. */
export function renewedExpiry(client, days = 30) {
  const base = daysLeft(client.expiryDate) >= 0 ? client.expiryDate : todayISO();
  return addDaysISO(base, days);
}

// ── Money ──────────────────────────────────────────────────────────────
export function money(amount, currency) {
  const n = Number(amount) || 0;
  return `${currency || "USD"} ${n.toLocaleString("en-US")}`;
}

// ── WhatsApp ───────────────────────────────────────────────────────────
/** Digits only, international format (country code, no + or spaces). */
export function waDigits(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  return digits;
}

export function whatsappLink(phone, message) {
  const digits = waDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function mailtoLink(email, subject, body) {
  if (!email) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
}

// ── Message templates ──────────────────────────────────────────────────
// Tokens: {name} {fullName} {service} {expiry} {price} {daysLeft} {business} {plan}
export const DEFAULT_TEMPLATES = {
  en: {
    whatsapp_before:
      "Hello {name}, your {service} subscription ends on {expiry} (in {daysLeft} day(s)). Renew now for {price} to keep watching without interruption. Reply here to renew.\n\n— {business}",
    whatsapp_expired:
      "Hello {name}, your {service} subscription expired on {expiry}. To keep watching, renew now for {price} and we will reactivate your account right away. Reply here to renew.\n\n— {business}",
    email_before_subject: "Your {service} subscription ends on {expiry}",
    email_before_body:
      "Hello {name},\n\nYour {service} subscription ends on {expiry} (in {daysLeft} day(s)).\n\nRenew now for {price} to keep watching without interruption — just reply to this email or message us on WhatsApp.\n\nThank you,\n{business}",
    email_expired_subject: "Your {service} subscription has expired",
    email_expired_body:
      "Hello {name},\n\nYour {service} subscription expired on {expiry}.\n\nTo keep watching, renew now for {price} and we will reactivate your account right away — just reply to this email or message us on WhatsApp.\n\nThank you,\n{business}",
  },
  kr: {
    whatsapp_before:
      "Bonjou {name}, abònman {service} ou ap fini {expiry} (nan {daysLeft} jou). Renouvle kounye a pou {price} pou w kontinye gade san koupe. Reponn isit la pou w renouvle.\n\n— {business}",
    whatsapp_expired:
      "Bonjou {name}, abònman {service} ou fini depi {expiry}. Pou w kontinye gade, renouvle kounye a pou {price} epi n ap aktive kont ou touswit. Reponn mesaj sa a pou w renouvle.\n\n— {business}",
    email_before_subject: "Abònman {service} ou ap fini {expiry}",
    email_before_body:
      "Bonjou {name},\n\nAbònman {service} ou ap fini {expiry} (nan {daysLeft} jou).\n\nRenouvle kounye a pou {price} pou w kontinye gade san koupe — reponn imèl sa a oswa ekri nou sou WhatsApp.\n\nMèsi,\n{business}",
    email_expired_subject: "Abònman {service} ou fini",
    email_expired_body:
      "Bonjou {name},\n\nAbònman {service} ou fini depi {expiry}.\n\nPou w kontinye gade, renouvle kounye a pou {price} epi n ap aktive kont ou touswit — reponn imèl sa a oswa ekri nou sou WhatsApp.\n\nMèsi,\n{business}",
  },
};

export function applyTemplate(str, client, settings) {
  if (!str) return "";
  const svc = SERVICES[client.service]?.label || client.service || "";
  const price = money(client.price, client.currency || settings?.currency);
  const d = daysLeft(client.expiryDate);
  const map = {
    "{name}": (client.name || "").trim().split(/\s+/)[0] || "there",
    "{fullName}": client.name || "",
    "{service}": svc,
    "{expiry}": fmtDate(client.expiryDate),
    "{price}": price,
    "{daysLeft}": String(Math.abs(d)),
    "{business}": settings?.business || "SubAlert",
    "{plan}": client.plan || svc,
  };
  let out = str;
  for (const [token, value] of Object.entries(map)) out = out.split(token).join(value);
  return out;
}

/** Pick the right template variant for a client (before-expiry vs expired). */
export function pickTemplates(client, settings, templates) {
  const lang = settings?.lang === "kr" ? "kr" : "en";
  const t = (templates && templates[lang]) || DEFAULT_TEMPLATES[lang];
  const expired = statusOf(client).key === "expired";
  return {
    whatsapp: applyTemplate(expired ? t.whatsapp_expired : t.whatsapp_before, client, settings),
    emailSubject: applyTemplate(expired ? t.email_expired_subject : t.email_before_subject, client, settings),
    emailBody: applyTemplate(expired ? t.email_expired_body : t.email_before_body, client, settings),
    variant: expired ? "expired" : "before",
  };
}

/** Why is this client in today's reminder queue? */
export function dueReason(client) {
  const d = daysLeft(client.expiryDate);
  if (d === -3) return "Expired 3 days ago — final follow-up";
  if (d < 0) return "Subscription expired — send renewal reminder";
  if (d === 0) return "Expires today";
  if (d <= 3) return "Expires in " + d + (d === 1 ? " day" : " days");
  return null;
}

// ── Export ─────────────────────────────────────────────────────────────
export function clientsToCSV(clients) {
  const head = ["Name", "Email", "WhatsApp", "Country", "Service", "Plan", "Price", "Currency", "Start", "Expiry", "Status"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = clients.map((c) => [
    c.name, c.email, c.phone, c.country,
    SERVICES[c.service]?.label || c.service, c.plan,
    c.price, c.currency, c.startDate, c.expiryDate, statusOf(c).label,
  ].map(esc).join(","));
  return [head.join(","), ...rows].join("\n");
}

export function downloadFile(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
