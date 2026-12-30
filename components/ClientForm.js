"use client";
// Add / edit client modal. Fields mirror the notification needs:
// name + WhatsApp number + email + service + price + expiry date.
import { useMemo, useState } from "react";
import { COUNTRIES, CURRENCIES, SERVICES, addDaysISO, todayISO } from "@/lib/utils";
import { IconX } from "./Icons";

export default function ClientForm({ initial, settings, onClose, onSave }) {
  const editing = Boolean(initial?.id);
  const [form, setForm] = useState(() => ({
    name: initial?.name || "",
    email: initial?.email || "",
    phone: initial?.phone || "",
    country: initial?.country || "HT",
    service: initial?.service || "netflix",
    plan: initial?.plan || "",
    price: initial?.price ?? settings?.prices?.netflix ?? 300,
    currency: initial?.currency || settings?.currency || "HTG",
    startDate: initial?.startDate || todayISO(),
    expiryDate: initial?.expiryDate || addDaysISO(todayISO(), 30),
    notes: initial?.notes || "",
  }));
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const pickService = (id) => {
    setForm((f) => ({
      ...f,
      service: id,
      // Prefill the seller's default price when adding a new client.
      price: editing ? f.price : (settings?.prices?.[id] ?? f.price),
    }));
  };

  const setDuration = (days) => {
    set("expiryDate", addDaysISO(form.startDate || todayISO(), days));
  };

  const durationHint = useMemo(() => {
    if (!form.startDate || !form.expiryDate) return "";
    const d = Math.round((new Date(form.expiryDate) - new Date(form.startDate)) / 86400000);
    return Number.isFinite(d) && d > 0 ? `${d} days between start and expiry` : "";
  }, [form.startDate, form.expiryDate]);

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError("Client name is required.");
    if (!form.phone.trim() && !form.email.trim()) {
      return setError("Add at least a WhatsApp number or an email — otherwise we can't notify this client.");
    }
    if (!form.expiryDate) return setError("Expiry date is required.");
    onSave({ ...form, name: form.name.trim(), price: Number(form.price) || 0 });
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-head">
          <h2>{editing ? "Edit client" : "Add a client"}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconX size={18} /></button>
        </div>

        <form onSubmit={submit} noValidate>
          <div className="field">
            <label>Service</label>
            <div className="seg" role="radiogroup" aria-label="Service">
              {Object.values(SERVICES).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="radio"
                  aria-checked={form.service === s.id}
                  className={`seg-opt${form.service === s.id ? " active" : ""}`}
                  style={form.service === s.id ? { borderColor: s.color, background: s.tint, color: s.color } : undefined}
                  onClick={() => pickService(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="cf-name">Client name *</label>
              <input id="cf-name" className="input" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Marie-Claire Jean" required />
            </div>
            <div className="field">
              <label htmlFor="cf-phone">WhatsApp number</label>
              <input id="cf-phone" className="input" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+509 3456 7890" inputMode="tel" />
              <small className="hint">Include the country code — used for WhatsApp reminders.</small>
            </div>
            <div className="field">
              <label htmlFor="cf-email">Email</label>
              <input id="cf-email" type="email" className="input" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="client@email.com" />
            </div>
            <div className="field">
              <label htmlFor="cf-country">Country</label>
              <select id="cf-country" className="input" value={form.country} onChange={(e) => set("country", e.target.value)}>
                {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="cf-plan">Plan / profile delivered</label>
              <input id="cf-plan" className="input" value={form.plan} onChange={(e) => set("plan", e.target.value)} placeholder="Profile 2 — your account email" />
            </div>
            <div className="field">
              <label htmlFor="cf-price">Price {form.currency && `(${form.currency})`}</label>
              <div className="price-row">
                <input id="cf-price" type="number" min="0" step="any" className="input" value={form.price} onChange={(e) => set("price", e.target.value)} />
                <select className="input price-cur" value={form.currency} onChange={(e) => set("currency", e.target.value)} aria-label="Currency">
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="cf-start">Start date</label>
              <input id="cf-start" type="date" className="input" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="cf-expiry">Expiry date *</label>
              <input id="cf-expiry" type="date" className="input" value={form.expiryDate} onChange={(e) => set("expiryDate", e.target.value)} required />
              <div className="quick-chips">
                {[30, 90, 365].map((d) => (
                  <button key={d} type="button" className="chip" onClick={() => setDuration(d)}>+{d} days</button>
                ))}
                {durationHint && <span className="hint">{durationHint}</span>}
              </div>
            </div>
            <div className="field full">
              <label htmlFor="cf-notes">Notes (optional)</label>
              <textarea id="cf-notes" className="input textarea" rows="2" value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Pays by MonCash, renews on the 5th…" />
            </div>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editing ? "Save changes" : "Add client"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
