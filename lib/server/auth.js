// ── Authentication & sessions (server-only) ────────────────────────────
// Users live in the `users` table (Supabase) with scrypt password hashes:
//   role "superadmin" — platform owner, sees/controls ALL workspaces
//   role "owner"      — a subscription seller ("sub-admin") of their OWN
//                       workspace only; cannot see any other seller's data
// Sessions are signed tokens in an HttpOnly cookie (HMAC-SHA256 with
// SESSION_SECRET). Every guard re-checks the user row (status/role) so a
// suspended account loses access immediately, even with a valid cookie.

import crypto from "node:crypto";
import { getUserById, publicUser } from "./supabase";

export const COOKIE_NAME = "subalert_session";
const SESSION_DAYS = 30;

function secret() {
  const s = process.env.SESSION_SECRET || "";
  if (s) return s;
  return process.env.NODE_ENV === "production" ? "" : "dev-only-insecure-secret";
}
export function passwordConfigured() {
  return Boolean(secret());
}

// ── Passwords (scrypt, timing-safe) ──────────────────────────────────────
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
  } catch { return false; }
}

// ── Invite codes (only the SHA-256 hash is stored) ───────────────────────
export function generateInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no confusing 0/O/1/I/L
  const raw = Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join("");
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}
export function hashCode(code) {
  return crypto.createHash("sha256").update(String(code || "").trim().toUpperCase()).digest("hex");
}

// ── Signed session tokens ────────────────────────────────────────────────
const b64url = (buf) => Buffer.from(buf).toString("base64url");
function sign(data) {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}
export function createSession(user) {
  const payload = {
    uid: user.id, email: user.email, role: user.role, ws: user.workspace_id,
    exp: Date.now() + SESSION_DAYS * 86400000,
  };
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}
export function verifySession(token) {
  try {
    if (!token || !secret()) return null;
    const [body, sig] = String(token).split(".");
    if (!body || !sig) return null;
    const a = Buffer.from(sig);
    const b = Buffer.from(sign(body));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.exp || payload.exp < Date.now() || !payload.uid) return null;
    return payload;
  } catch { return null; }
}
function secureFlag() {
  return process.env.NODE_ENV === "production" ? "; Secure" : "";
}
export function sessionCookie(user) {
  return `${COOKIE_NAME}=${createSession(user)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secureFlag()}`;
}
export function clearCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secureFlag()}`;
}
function tokenFromReq(req) {
  try {
    const header = req.headers.get("cookie") || "";
    const match = header.split(";").map((s) => s.trim()).find((s) => s.startsWith(COOKIE_NAME + "="));
    return match ? decodeURIComponent(match.slice(COOKIE_NAME.length + 1)) : null;
  } catch { return null; }
}
/** Verified token payload (no DB lookup). */
export function getSession(req) {
  return verifySession(tokenFromReq(req));
}
/** Verified token + fresh DB user (status/role re-checked). Null if invalid/suspended. */
export async function requireUser(req) {
  const payload = getSession(req);
  if (!payload) return null;
  const user = await getUserById(payload.uid).catch(() => null);
  if (!user || user.status !== "active") return null;
  return { ...publicUser(user), pass_hash: user.pass_hash };
}
export function unauthorized(message = "Login required. Please sign in.") {
  return Response.json({ ok: false, mode: "unauthorized", message }, { status: 401 });
}
export function forbidden(message = "You don't have access to that.") {
  return Response.json({ ok: false, mode: "forbidden", message }, { status: 403 });
}

// ── Minimal per-instance rate limit ──────────────────────────────────────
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
