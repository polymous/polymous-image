// POST /api/auth/setup { email, password } — first-time admin creation ONLY.
// Works exactly once (when no admin exists). The owner sets this password
// in their own browser; it is hashed (scrypt) server-side and never stored
// anywhere else.
import { hashPassword, sessionCookie, rateLimited, passwordConfigured } from "@/lib/server/auth";
import { getAdminAuth, setAdminAuth } from "@/lib/server/supabase";

export async function POST(req) {
  if (!passwordConfigured()) {
    return Response.json({ ok: false, message: "Server auth is not configured (SESSION_SECRET missing)." }, { status: 500 });
  }
  if (rateLimited(req, "setup")) {
    return Response.json({ ok: false, message: "Too many attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  const existing = await getAdminAuth().catch(() => null);
  if (existing) {
    return Response.json({ ok: false, message: "Admin already exists. Please log in." }, { status: 409 });
  }
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!email.includes("@")) return Response.json({ ok: false, message: "Enter a valid admin email." }, { status: 400 });
  if (password.length < 10) return Response.json({ ok: false, message: "Password must be at least 10 characters." }, { status: 400 });

  await setAdminAuth({ email, passHash: hashPassword(password), createdAt: new Date().toISOString() });
  return Response.json(
    { ok: true, email },
    { headers: { "Set-Cookie": sessionCookie(email) } }
  );
}
