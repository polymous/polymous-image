// POST /api/auth/login { email, password } → sets HttpOnly session cookie.
import { verifyPassword, sessionCookie, rateLimited, passwordConfigured } from "@/lib/server/auth";
import { getAdminAuth } from "@/lib/server/supabase";

export async function POST(req) {
  if (!passwordConfigured()) {
    return Response.json({ ok: false, message: "Server auth is not configured (SESSION_SECRET missing)." }, { status: 500 });
  }
  if (rateLimited(req, "login")) {
    return Response.json({ ok: false, message: "Too many attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  const admin = await getAdminAuth().catch(() => null);
  if (!admin) {
    return Response.json({ ok: false, setupNeeded: true, message: "No admin account yet — create one on this page first." }, { status: 409 });
  }
  const emailOk = admin.email === email;
  const passOk = emailOk && verifyPassword(password, admin.passHash);
  if (!passOk) {
    return Response.json({ ok: false, message: "Incorrect email or password." }, { status: 401 });
  }
  return Response.json(
    { ok: true, email },
    { headers: { "Set-Cookie": sessionCookie(email) } }
  );
}
