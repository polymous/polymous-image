"use client";
// "My accounts": the Netflix / Disney+ / Prime accounts YOU pay for,
// with their renewal dates and how many profiles you've sold on each.
import { useState } from "react";
import Shell from "@/components/Shell";
import { IconPlus, IconEdit, IconTrash, IconRenew, IconX, IconCheck, IconKey } from "@/components/Icons";
import { KEYS, useLocalState } from "@/lib/store";
import { SERVICES, CURRENCIES, daysLeft, fmtDate, money, renewedExpiry, todayISO, uid, addDaysISO } from "@/lib/utils";

function accountStatus(a) {
  const d = daysLeft(a.renewsOn);
  if (d < 0) return { key: "expired", label: `Expired ${-d}d ago` };
  if (d === 0) return { key: "expiring", label: "Renews today" };
  if (d <= 3) return { key: "expiring", label: `Renews in ${d}d` };
  return { key: "active", label: `Renews in ${d}d` };
}

function AccountForm({ initial, onClose, onSave }) {
  const editing = Boolean(initial?.id);
  const [f, setF] = useState(() => ({
    service: initial?.service || "netflix",
    label: initial?.label || "",
    holder: initial?.holder || "",
    renewsOn: initial?.renewsOn || addDaysISO(todayISO(), 30),
    cost: initial?.cost ?? "",
    currency: initial?.currency || "HTG",
    slots: initial?.slots || "",
  }));
  const [error, setError] = useState("");
  const set = (k, v) => setF((prev) => ({ ...prev, [k]: v }));

  const submit = (e) => {
    e.preventDefault();
    if (!f.label.trim()) return setError("Give the account a label (e.g. Main account — 4K Premium).");
    if (!f.renewsOn) return setError("Renewal date is required.");
    onSave({ ...f, label: f.label.trim(), cost: Number(f.cost) || 0 });
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-head">
          <h2>{editing ? "Edit account" : "Add an account you pay for"}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconX size={18} /></button>
        </div>
        <form onSubmit={submit} noValidate>
          <div className="field" style={{ marginBottom: 14 }}>
            <label>Service</label>
            <div className="seg">
              {Object.values(SERVICES).map((s) => (
                <button
                  key={s.id} type="button"
                  className={`seg-opt${f.service === s.id ? " active" : ""}`}
                  style={f.service === s.id ? { borderColor: s.color, background: s.tint, color: s.color } : undefined}
                  onClick={() => set("service", s.id)}
                >{s.label}</button>
              ))}
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="af-label">Label *</label>
              <input id="af-label" className="input" value={f.label} onChange={(e) => set("label", e.target.value)} placeholder="Main account — 4K Premium" />
            </div>
            <div className="field">
              <label htmlFor="af-holder">Holder email / name</label>
              <input id="af-holder" className="input" value={f.holder} onChange={(e) => set("holder", e.target.value)} placeholder="account@email.com" />
            </div>
            <div className="field">
              <label htmlFor="af-date">Renews on *</label>
              <input id="af-date" type="date" className="input" value={f.renewsOn} onChange={(e) => set("renewsOn", e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="af-cost">Your cost</label>
              <div className="price-row">
                <input id="af-cost" type="number" min="0" step="any" className="input" value={f.cost} onChange={(e) => set("cost", e.target.value)} placeholder="0" />
                <select className="input price-cur" value={f.currency} onChange={(e) => set("currency", e.target.value)} aria-label="Currency">
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="field full">
              <label htmlFor="af-slots">Profiles sold</label>
              <input id="af-slots" className="input" value={f.slots} onChange={(e) => set("slots", e.target.value)} placeholder="e.g. 3 of 5 profiles sold" />
            </div>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editing ? "Save changes" : "Add account"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useLocalState(KEYS.accounts, []);
  const [formFor, setFormFor] = useState(null);
  const [toast, setToast] = useState("");
  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 3200); };

  const sorted = [...accounts].sort((a, b) => a.renewsOn.localeCompare(b.renewsOn));
  const monthlyCost = accounts.reduce((sum, a) => sum + (Number(a.cost) || 0), 0);

  const save = (data) => {
    if (formFor && formFor !== "new") {
      setAccounts((cs) => cs.map((a) => (a.id === formFor.id ? { ...a, ...data } : a)));
      say("Account updated.");
    } else {
      setAccounts((cs) => [{ ...data, id: uid(), demo: false }, ...cs]);
      say("Account added.");
    }
    setFormFor(null);
  };

  const remove = (a) => {
    if (!confirm(`Remove "${a.label}"?`)) return;
    setAccounts((cs) => cs.filter((x) => x.id !== a.id));
    say("Account removed.");
  };

  const renew = (a) => {
    const next = renewedExpiry({ expiryDate: a.renewsOn }, 30);
    setAccounts((cs) => cs.map((x) => (x.id === a.id ? { ...x, renewsOn: next } : x)));
    say(`"${a.label}" renewed until ${fmtDate(next)}.`);
  };

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">My accounts</h1>
          <p className="page-sub">The Netflix, Disney+ and Prime accounts you pay for — and when they&apos;ll cut.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setFormFor("new")}><IconPlus size={17} /> Add account</button>
      </div>

      {accounts.length > 0 && (
        <div className="grid-stats" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
          <div className="stat"><p className="stat-label">Accounts tracked</p><p className="stat-value">{accounts.length}</p></div>
          <div className="stat"><p className="stat-label">Due in ≤ 3 days</p><p className="stat-value c-amber">{accounts.filter((a) => accountStatus(a).key !== "active").length}</p></div>
          <div className="stat"><p className="stat-label">Total cost tracked</p><p className="stat-value" style={{ fontSize: 22, paddingTop: 6 }}>{monthlyCost.toLocaleString()}</p><p className="stat-note">mixed currencies — see each card</p></div>
        </div>
      )}

      {sorted.length === 0 ? (
        <section className="card">
          <div className="empty">
            <IconKey size={34} />
            <h3 style={{ marginTop: 10 }}>No supplier accounts yet</h3>
            <p>Add the accounts you pay for so SubAlert can warn you before Netflix, Disney+ or Prime cuts them.</p>
            <button type="button" className="btn btn-primary" onClick={() => setFormFor("new")}><IconPlus size={17} /> Add your first account</button>
          </div>
        </section>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(290px,1fr))", gap: 16 }}>
          {sorted.map((a) => {
            const st = accountStatus(a);
            const service = SERVICES[a.service] || SERVICES.netflix;
            return (
              <article className="card card-pad" key={a.id}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                  <span className="svc-pill" style={{ background: service.tint, color: service.color }}>{service.label}</span>
                  <span className={`status-pill st-${st.key}`}>{st.label}</span>
                </div>
                <h2 className="card-title" style={{ marginTop: 12 }}>
                  {a.label} {a.demo && <span className="demo-tag">DEMO</span>}
                </h2>
                <p className="card-sub">{a.holder || "—"}</p>
                <div style={{ marginTop: 12 }}>
                  <div className="kv"><span className="k">Renews on</span><span className="v">{fmtDate(a.renewsOn)}</span></div>
                  <div className="kv"><span className="k">Your cost</span><span className="v">{money(a.cost, a.currency)}</span></div>
                  <div className="kv"><span className="k">Profiles</span><span className="v">{a.slots || "—"}</span></div>
                </div>
                <div style={{ display: "flex", gap: 7, marginTop: 16, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => renew(a)}><IconRenew size={15} /> Renew +30d</button>
                  <button type="button" className="icon-btn" onClick={() => setFormFor(a)} title="Edit account" aria-label="Edit account"><IconEdit size={16} /></button>
                  <button type="button" className="icon-btn danger" onClick={() => remove(a)} title="Remove account" aria-label="Remove account"><IconTrash size={16} /></button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {formFor && (
        <AccountForm initial={formFor === "new" ? null : formFor} onClose={() => setFormFor(null)} onSave={save} />
      )}
      {toast && <div className="toast" role="status"><IconCheck size={17} /> {toast}</div>}
    </Shell>
  );
}
