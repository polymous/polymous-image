// POST /api/auth/setup { email, password, business? } — first-time SUPERADMIN
// creation only (works once, when no users exist). The owner sets this
// password in their own browser; only a scrypt hash is stored.
import { hashPassword, sessionCookie, rateLimited, passwordConfigured } from "@/lib/server/auth";
import { ensureLegacyMigration, listUsers, createWorkspace, createUser } from "@/lib/server/supabase";

export async function POST(req) {
  if (!passwordConfigured()) {
    return Response.json({ ok: false, message: "Server auth is not configured (SESSION_SECRET missing)." }, { status: 500 });
  }
  if (rateLimited(req, "setup")) {
    return Response.json({ ok: false, message: "Too many attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  await ensureLegacyMigration().catch(() => {});
  const existing = await listUsers().catch(() => []);
  if (existing.length) {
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

  const business = String(body?.business || "").trim() || "My Streaming Shop";
  const trialEnds = new Date(Date.now() + 7 * 86400000).toISOString();
  const workspace = await createWorkspace({
    name: business,
    settings: { business, currency: "HTG", lang: "en", plan: { status: "trial", endsAt: trialEnds } },
  });
  const user = await createUser({ email, passHash: hashPassword(password), role: "superadmin", workspaceId: workspace.id });
  return Response.json(
    { ok: true, email, role: user.role, workspaceId: workspace.id },
    { headers: { "Set-Cookie": sessionCookie(user) } }
  );
}
