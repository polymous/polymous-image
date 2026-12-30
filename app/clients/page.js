"use client";
import { useMemo, useState } from "react";
import Shell from "@/components/Shell";
import ClientForm from "@/components/ClientForm";
import NotifyButtons from "@/components/NotifyButtons";
import { IconPlus, IconSearch, IconEdit, IconTrash, IconRenew, IconDownload, IconCheck } from "@/components/Icons";
import {
  KEYS, DEFAULT_SETTINGS, useLocalState, defaultTemplates, logNotification,
} from "@/lib/store";
import {
  SERVICES, COUNTRIES, statusOf, countdownLabel, fmtDate, money,
  renewedExpiry, todayISO, uid, clientsToCSV, downloadFile,
} from "@/lib/utils";

const initials = (name) =>
  (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

export default function ClientsPage() {
  const [clients, setClients] = useLocalState(KEYS.clients, []);
  const [settings] = useLocalState(KEYS.settings, DEFAULT_SETTINGS);
  const [templates] = useLocalState(KEYS.templates, defaultTemplates());
  const [q, setQ] = useState("");
  const [svc, setSvc] = useState("all");
  const [status, setStatus] = useState("all");
  const [country, setCountry] = useState("all");
  const [sort, setSort] = useState("expiry");
  const [formFor, setFormFor] = useState(null); // null | "new" | client
  const [toast, setToast] = useState("");

  const say = (m) => { setToast(m); setTimeout(() => setToast(""), 3200); };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = clients.filter((c) => {
      if (svc !== "all" && c.service !== svc) return false;
      if (status !== "all" && statusOf(c).key !== status) return false;
      if (country !== "all" && c.country !== country) return false;
      if (needle && !`${c.name} ${c.email} ${c.phone} ${c.plan}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "price-desc") return Number(b.price || 0) - Number(a.price || 0);
      return a.expiryDate.localeCompare(b.expiryDate);
    });
    return list;
  }, [clients, q, svc, status, country, sort]);

  const expiredCount = clients.filter((c) => statusOf(c).key === "expired").length;

  const save = (data) => {
    if (formFor && formFor !== "new") {
      setClients((cs) => cs.map((c) => (c.id === formFor.id ? { ...c, ...data } : c)));
      say(`${data.name} updated.`);
    } else {
      setClients((cs) => [{ ...data, id: uid(), notifications: [] }, ...cs]);
      say(`${data.name} added.`);
    }
    setFormFor(null);
  };

  const remove = (c) => {
    if (!confirm(`Delete ${c.name}? This removes the client and their notification history.`)) return;
    setClients((cs) => cs.filter((x) => x.id !== c.id));
    say(`${c.name} deleted.`);
  };

  const renew = (client) => {
    const wasExpired = statusOf(client).key === "expired";
    const newExpiry = renewedExpiry(client, 30);
    setClients((cs) =>
      cs.map((c) => (c.id === client.id ? { ...c, startDate: wasExpired ? todayISO() : c.expiryDate, expiryDate: newExpiry } : c))
    );
    say(`${client.name} renewed until ${fmtDate(newExpiry)}.`);
  };

  const exportCSV = () => {
    downloadFile("subalert-clients.csv", clientsToCSV(filtered), "text/csv");
    say("CSV downloaded.");
  };

  const onLog = (id) => (entry) => setClients((cs) => logNotification(cs, id, entry));

  return (
    <Shell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Clients</h1>
          <p className="page-sub">
            {clients.length} client{clients.length === 1 ? "" : "s"}
            {expiredCount > 0 && <> · <span style={{ color: "var(--red)", fontWeight: 700 }}>{expiredCount} expired</span></>}
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-ghost" onClick={exportCSV}><IconDownload size={17} /> Export CSV</button>
          <button type="button" className="btn btn-primary" onClick={() => setFormFor("new")}><IconPlus size={17} /> Add client</button>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <IconSearch size={18} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, WhatsApp, plan…" aria-label="Search clients" />
        </div>
        <div className="chip-row" role="tablist" aria-label="Filter by service">
          <button type="button" className={`chip${svc === "all" ? " active" : ""}`} onClick={() => setSvc("all")}>All services</button>
          {Object.values(SERVICES).map((s) => (
            <button key={s.id} type="button" className={`chip${svc === s.id ? " active" : ""}`} onClick={() => setSvc(s.id)}>{s.label}</button>
          ))}
        </div>
      </div>

      <div className="toolbar">
        <div className="chip-row" aria-label="Filter by status">
          <button type="button" className={`chip${status === "all" ? " active" : ""}`} onClick={() => setStatus("all")}>Any status</button>
          <button type="button" className={`chip${status === "active" ? " active" : ""}`} onClick={() => setStatus("active")}>Active</button>
          <button type="button" className={`chip${status === "expiring" ? " active" : ""}`} onClick={() => setStatus("expiring")}>Expiring soon</button>
          <button type="button" className={`chip${status === "expired" ? " active" : ""}`} onClick={() => setStatus("expired")}>Expired</button>
        </div>
        <select className="input" style={{ width: 180 }} value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Filter by country">
          <option value="all">All countries</option>
          {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
        </select>
        <select className="input" style={{ width: 180 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort clients">
          <option value="expiry">Soonest expiry first</option>
          <option value="name">Name A–Z</option>
          <option value="price-desc">Highest price</option>
        </select>
      </div>

      <section className="card" aria-label="Client list">
        {filtered.length === 0 ? (
          <div className="empty">
            <h3>{clients.length === 0 ? "No clients yet" : "No client matches your filters"}</h3>
            <p>{clients.length === 0 ? "Add your first streaming client — name, WhatsApp, service and expiry date is all it takes." : "Try a different search or clear the filters."}</p>
            {clients.length === 0 && (
              <button type="button" className="btn btn-primary" onClick={() => setFormFor("new")}><IconPlus size={17} /> Add your first client</button>
            )}
          </div>
        ) : (
          <div className="client-list">
            {filtered.map((c) => {
              const st = statusOf(c);
              const service = SERVICES[c.service] || SERVICES.netflix;
              return (
                <div className="client-row" key={c.id}>
                  <span className="avatar" style={{ background: service.color }} aria-hidden="true">{initials(c.name)}</span>
                  <div className="row-main">
                    <p className="row-name">
                      {c.name}
                      {c.demo && <span className="demo-tag">DEMO</span>}
                    </p>
                    <p className="row-meta">
                      {c.phone || "No WhatsApp"} · {c.email || "No email"}
                      {c.notes ? ` · ${c.notes}` : ""}
                    </p>
                    <div className="row-tags">
                      <span className="svc-pill" style={{ background: service.tint, color: service.color }}>{service.label}</span>
                      {c.plan && <span className="small">{c.plan}</span>}
                      <span className="small">{c.country}</span>
                    </div>
                  </div>
                  <div className="row-date">
                    <p className="d">{fmtDate(c.expiryDate)}</p>
                    <span className={`count-chip${st.key !== "active" ? ` cd-${st.key}` : ""}`}>{countdownLabel(c)}</span>
                  </div>
                  <p className="row-price">{money(c.price, c.currency)}</p>
                  <div className="row-actions">
                    <NotifyButtons client={c} settings={settings} templates={templates} onLog={onLog(c.id)} />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => renew(c)} title="Renew for 30 days"><IconRenew size={15} /> Renew</button>
                    <button type="button" className="icon-btn" onClick={() => setFormFor(c)} title="Edit client" aria-label={`Edit ${c.name}`}><IconEdit size={16} /></button>
                    <button type="button" className="icon-btn danger" onClick={() => remove(c)} title="Delete client" aria-label={`Delete ${c.name}`}><IconTrash size={16} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {formFor && (
        <ClientForm
          initial={formFor === "new" ? null : formFor}
          settings={settings}
          onClose={() => setFormFor(null)}
          onSave={save}
        />
      )}
      {toast && <div className="toast" role="status"><IconCheck size={17} /> {toast}</div>}
    </Shell>
  );
}
