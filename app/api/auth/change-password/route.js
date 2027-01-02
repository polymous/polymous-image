// POST /api/auth/change-password { current, next } — admin session required.
import { getSession, unauthorized, hashPassword, verifyPassword, rateLimited } from "@/lib/server/auth";
import { getAdminAuth, setAdminAuth } from "@/lib/server/supabase";

export async function POST(req) {
  const session = getSession(req);
  if (!session) return unauthorized();
  if (rateLimited(req, "change-password")) {
    return Response.json({ ok: false, message: "Too many attempts. Wait a few minutes." }, { status: 429 });
  }
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  const admin = await getAdminAuth().catch(() => null);
  if (!admin) return Response.json({ ok: false, message: "Admin account not found." }, { status: 404 });
  if (!verifyPassword(String(body?.current || ""), admin.passHash)) {
    return Response.json({ ok: false, message: "Current password is incorrect." }, { status: 401 });
  }
  const next = String(body?.next || "");
  if (next.length < 10) return Response.json({ ok: false, message: "New password must be at least 10 characters." }, { status: 400 });
  await setAdminAuth({ ...admin, passHash: hashPassword(next), passwordUpdatedAt: new Date().toISOString() });
  return Response.json({ ok: true });
}
