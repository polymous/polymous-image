// POST /api/auth/change-password { current, next } — signed-in user required.
import { requireUser, unauthorized, hashPassword, verifyPassword, rateLimited } from "@/lib/server/auth";
import { updateUser } from "@/lib/server/supabase";

export async function POST(req) {
  const user = await requireUser(req).catch(() => null);
  if (!user) return unauthorized();
  if (rateLimited(req, "change-password")) {
    return Response.json({ ok: false, message: "Too many attempts. Wait a few minutes." }, { status: 429 });
  }
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, message: "Invalid request body." }, { status: 400 });
  }
  if (!verifyPassword(String(body?.current || ""), user.pass_hash)) {
    return Response.json({ ok: false, message: "Current password is incorrect." }, { status: 401 });
  }
  const next = String(body?.next || "");
  if (next.length < 10) return Response.json({ ok: false, message: "New password must be at least 10 characters." }, { status: 400 });
  await updateUser(user.id, { pass_hash: hashPassword(next) });
  return Response.json({ ok: true });
}
