// POST /api/auth/register { code, email, password, business? }
// Owner ("sub-admin") registration via a superadmin-issued invite code.
// The seller sets their OWN password; the invite is single-use + expiring.
import { hashPassword, hashCode, sessionCookie, rateLimited, passwordConfigured } from "@/lib/server/auth";
import { ensureLegacyMigration, getInviteByHash, updateInvite, getUserByEmail, createWorkspace, createUser } from "@/lib/server/supabase";

export async function POST(req) {
  if (!passwordConfigured()) {
    return Response.json({ ok: false, message: "Server auth is not configured (SESSION_SECRET missing)." }, { status: 500 });
  }
  if (rateLimited(req, "register", 8)) {
    return Response.json({ ok: false, message: "Too many attempts. Wait a few minutes and try again." }, { status: 429 });
  }
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  const code = String(body?.code || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!code) return Response.json({ ok: false, message: "An invite code is required. Ask the platform admin for one." }, { status: 400 });
  if (!email.includes("@")) return Response.json({ ok: false, message: "Enter a valid email." }, { status: 400 });
  if (password.length < 10) return Response.json({ ok: false, message: "Password must be at least 10 characters." }, { status: 400 });

  await ensureLegacyMigration().catch(() => {});
  const invite = await getInviteByHash(hashCode(code)).catch(() => null);
  if (!invite || invite.status !== "active") {
    return Response.json({ ok: false, message: "This invite code is invalid, already used, or revoked." }, { status: 400 });
  }
  if (new Date(invite.expires_at) < new Date()) {
    return Response.json({ ok: false, message: "This invite code has expired. Ask the admin for a new one." }, { status: 400 });
  }
  if (invite.email_hint && invite.email_hint.toLowerCase() !== email) {
    return Response.json({ ok: false, message: "This invite was issued for a different email address." }, { status: 400 });
  }
  const taken = await getUserByEmail(email).catch(() => null);
  if (taken) return Response.json({ ok: false, message: "An account with this email already exists. Please sign in." }, { status: 409 });

  const business = String(body?.business || "").trim() || email.split("@")[0];
  const trialEnds = new Date(Date.now() + 7 * 86400000).toISOString();
  const workspace = await createWorkspace({
    name: business,
    settings: { business, currency: "HTG", lang: "en", plan: { status: "trial", endsAt: trialEnds } },
  });
  const user = await createUser({ email, passHash: hashPassword(password), role: "owner", workspaceId: workspace.id });
  await updateInvite(invite.id, { status: "used", used_at: new Date().toISOString(), used_by: user.id }).catch(() => {});

  return Response.json(
    { ok: true, email, role: user.role, workspaceId: workspace.id },
    { headers: { "Set-Cookie": sessionCookie(user) } }
  );
}
