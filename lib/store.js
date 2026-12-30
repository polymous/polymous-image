"use client";
// ── SubAlert local data layer ──────────────────────────────────────────
// Lightweight by design: all data lives in this browser's localStorage.
// The shape (clients / accounts / settings / templates) mirrors a future
// Supabase/Postgres schema — see README "Going fully automatic" for the
// migration path. No server or account needed to use the app today.

import { useEffect, useState } from "react";
import { DEFAULT_TEMPLATES, offsetISO, uid } from "./utils";

export const KEYS = {
  user: "subalert.user",
  session: "subalert.session",
  clients: "subalert.clients",
  accounts: "subalert.accounts",
  settings: "subalert.settings",
  templates: "subalert.templates",
  seeded: "subalert.seeded",
};

export function loadJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full/blocked — app keeps working in-memory */
  }
}

export function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

/** React state persisted to localStorage. Returns [value, setValue, ready]. */
export function useLocalState(key, fallback) {
  const [value, setValue] = useState(fallback);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const stored = loadJSON(key, null);
    if (stored !== null) setValue(stored);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (ready) saveJSON(key, value);
  }, [key, value, ready]);
  return [value, setValue, ready];
}

export const DEFAULT_SETTINGS = {
  business: "My Streaming Shop",
  replyWhatsApp: "",
  currency: "HTG",
  prices: { netflix: 300, disney: 250, prime: 250 },
  lang: "en",
  auto: { before3: true, onExpiry: true, after1: true, after3: false, digest: true },
};

export function defaultTemplates() {
  return JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
}

function demoClient(o) {
  return {
    id: uid(),
    name: o.name,
    email: o.email || "",
    phone: o.phone || "",
    country: o.country || "HT",
    service: o.service,
    plan: o.plan || "",
    price: o.price,
    currency: o.currency,
    startDate: offsetISO(o.startDays ?? -28),
    expiryDate: offsetISO(o.expiryDays),
    notes: o.notes || "",
    demo: true,
    notifications: o.notifications || [],
  };
}

export function seedClients() {
  return [
    demoClient({
      name: "Wideline Dorvil", email: "wideline@example.com", phone: "+50934567890",
      country: "HT", service: "netflix", plan: "Profile 2", price: 300, currency: "HTG",
      expiryDays: -2, notes: "Pays by MonCash",
    }),
    demoClient({
      name: "Peterson Blanc", email: "peterson@example.com", phone: "+50944112233",
      country: "HT", service: "prime", plan: "Profile 1", price: 250, currency: "HTG",
      expiryDays: -5,
    }),
    demoClient({
      name: "Carlos Méndez", email: "carlos@example.com", phone: "+18095550123",
      country: "DO", service: "disney", plan: "Profile 3", price: 350, currency: "DOP",
      expiryDays: 1,
    }),
    demoClient({
      name: "Sarah Johnson", email: "sarah@example.com", phone: "+17865550198",
      country: "US", service: "prime", plan: "Kids profile", price: 6, currency: "USD",
      expiryDays: 2,
    }),
    demoClient({
      name: "Emmanuel Louis", email: "emmanuel@example.com", phone: "+50937889900",
      country: "HT", service: "netflix", plan: "Profile 4", price: 300, currency: "HTG",
      expiryDays: 18, startDays: -12,
    }),
    demoClient({
      name: "Ana Ramírez", email: "ana@example.com", phone: "+18095550777",
      country: "DO", service: "disney", plan: "Profile 1", price: 350, currency: "DOP",
      expiryDays: 12, startDays: -18,
    }),
  ];
}

export function seedAccounts() {
  return [
    {
      id: uid(), service: "netflix", label: "Main account — 4K Premium",
      holder: "shopflix@example.com", renewsOn: offsetISO(4),
      cost: 2400, currency: "HTG", slots: "4 of 5 profiles sold", demo: true,
    },
    {
      id: uid(), service: "disney", label: "Family account",
      holder: "shopdisney@example.com", renewsOn: offsetISO(9),
      cost: 1800, currency: "HTG", slots: "2 of 5 profiles sold", demo: true,
    },
    {
      id: uid(), service: "prime", label: "Prime Video account",
      holder: "shopprime@example.com", renewsOn: offsetISO(-1),
      cost: 1200, currency: "HTG", slots: "1 of 3 profiles sold", demo: true,
    },
  ];
}

/** First-run seed: demo clients/accounts so the dashboard shows real states. */
export function ensureSeed() {
  if (loadJSON(KEYS.seeded, false)) return;
  if (loadJSON(KEYS.clients, null) === null) saveJSON(KEYS.clients, seedClients());
  if (loadJSON(KEYS.accounts, null) === null) saveJSON(KEYS.accounts, seedAccounts());
  const s = loadJSON(KEYS.settings, null);
  if (!s) saveJSON(KEYS.settings, { ...DEFAULT_SETTINGS });
  else saveJSON(KEYS.settings, { ...DEFAULT_SETTINGS, ...s, auto: { ...DEFAULT_SETTINGS.auto, ...(s.auto || {}) }, prices: { ...DEFAULT_SETTINGS.prices, ...(s.prices || {}) } });
  if (loadJSON(KEYS.templates, null) === null) saveJSON(KEYS.templates, defaultTemplates());
  saveJSON(KEYS.seeded, true);
}

export function getSession() {
  return loadJSON(KEYS.session, null);
}

export function getUser() {
  return loadJSON(KEYS.user, null);
}

export function startSession(user) {
  saveJSON(KEYS.user, user);
  saveJSON(KEYS.session, { email: user.email, at: new Date().toISOString() });
  ensureSeed();
}

export function endSession() {
  removeKey(KEYS.session);
}

/** Append a notification entry to a client and persist the list. */
export function logNotification(clients, clientId, entry) {
  return clients.map((c) =>
    c.id === clientId
      ? { ...c, notifications: [{ id: uid(), at: new Date().toISOString(), ...entry }, ...(c.notifications || [])] }
      : c
  );
}

/** Flatten every client's notifications into one history list, newest first. */
export function allNotifications(clients) {
  const out = [];
  for (const c of clients || []) {
    for (const n of c.notifications || []) out.push({ ...n, clientName: c.name, service: c.service });
  }
  return out.sort((a, b) => new Date(b.at) - new Date(a.at));
}
