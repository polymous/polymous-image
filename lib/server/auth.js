// ── Admin authentication (server-only) ─────────────────────────────────
// Single-admin model: one owner account. The password hash (scrypt) lives
// in the Supabase workspace settings (lib/server/supabase.js getAdminAuth)
// and NEVER leaves the server. Sessions are signed tokens in an HttpOnly
// cookie (HMAC-SHA256 with SESSION_SECRET from Vercel env).

import crypto from "node:crypto";

export const COOKIE_NAME = "subalert_session";
const SESSION_DAYS = 30;

function secret() {
  const s = process.env.SESSION_SECRET || "";
  if (s) return s;
  // Dev-only fallback so local development works without env setup.
  return process.env.NODE_ENV === "production" ? "" : "dev-only-insecure-secret";
}

export function passwordConfigured() {
  return Boolean(secret());
}

// ── Password hashing (scrypt, timing-safe compare) ─────────────────────
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hashHex] = String(stored || "").split("$");
    if (scheme !== "scrypt" || !salt || !hashHex) return false;
    const expected = Buffer.from(hashHex, "hex");
    const actual = crypto.scryptSync(String(password), salt, expected.length);
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// ── Signed session tokens ───────────────────────────────────────────────
const b64url = (buf) => Buffer.from(buf).toString("base64url");

function sign(data) {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

export function createSession(email) {
  const payload = { email: String(email).toLowerCase(), exp: Date.now() + SESSION_DAYS * 86400000 };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

export function verifySession(token) {
  try {
    if (!token || !secret()) return null;
    const [body, sig] = String(token).split(".");
    if (!body || !sig) return null;
    const expected = sign(body);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookie(email) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${createSession(email)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

export function clearCookie() {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

/** Extract + verify the session from a request. Returns payload or null. */
export function getSession(req) {
  try {
    const header = req.headers.get("cookie") || "";
    const match = header.split(";").map((s) => s.trim()).find((s) => s.startsWith(COOKIE_NAME + "="));
    if (!match) return null;
    return verifySession(decodeURIComponent(match.slice(COOKIE_NAME.length + 1)));
  } catch {
    return null;
  }
}

export function unauthorized(message = "Login required. Please sign in as admin.") {
  return Response.json({ ok: false, mode: "unauthorized", message }, { status: 401 });
}

// ── Minimal per-instance rate limit (login/setup attempts) ─────────────
// Serverless instances are ephemeral, so this is a speed bump, not a wall.
// IN-production hardening (WAF / Upstash) is documented in docs/ADMIN-RESUME.md.
const attempts = new Map();
export function rateLimited(req, action, max = 6, windowMs = 5 * 60 * 1000) {
  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const key = `${action}:${ip}`;
  const now = Date.now();
  const rec = attempts.get(key);
  if (!rec || now - rec.start > windowMs) {
    attempts.set(key, { start: now, count: 1 });
    return false;
  }
  rec.count++;
  return rec.count > max;
}
