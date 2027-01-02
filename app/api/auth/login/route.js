// POST /api/auth/login { email, password } → HttpOnly session cookie.
// Suspended accounts are rejected (superadmin controls access).
import { verifyPassword, sessionCookie, rateLimited, passwordConfigured } from "@/lib/server/auth";
import { ensureLegacyMigration, getUserByEmail, touchLogin, listUsers } from "@/lib/server/supabase";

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

  await ensureLegacyMigration().catch(() => {});
  const user = await getUserByEmail(email).catch(() => null);
  if (!user) {
    const any = await listUsers().catch(() => []);
    if (!any.length) return Response.json({ ok: false, setupNeeded: true, message: "No admin account yet — create one on this page first." }, { status: 409 });
    return Response.json({ ok: false, message: "Incorrect email or password." }, { status: 401 });
  }
  if (!verifyPassword(password, user.pass_hash)) {
    return Response.json({ ok: false, message: "Incorrect email or password." }, { status: 401 });
  }
  if (user.status !== "active") {
    return Response.json({ ok: false, suspended: true, message: "This account is suspended. Contact the platform admin." }, { status: 403 });
  }
  await touchLogin(user.id).catch(() => {});
  return Response.json(
    { ok: true, email: user.email, role: user.role, workspaceId: user.workspace_id },
    { headers: { "Set-Cookie": sessionCookie(user) } }
  );
}
