// POST /api/notify/email  { to, subject, text } — sends via Resend when
// configured (lib/server/notify.js), otherwise mode:"demo" for mailto fallback.
import { sendEmail } from "@/lib/server/notify";
import { requireUser, unauthorized } from "@/lib/server/auth";

export async function POST(req) {
  if (!(await requireUser(req).catch(() => null))) return unauthorized();
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, mode: "error", message: "Invalid JSON body" }, { status: 400 });
  }
  const r = await sendEmail(body || {});
  if (r.mode === "demo") {
    return Response.json({ ...r, message: "Email provider not connected yet. Add RESEND_API_KEY and EMAIL_FROM on Vercel to send automatically — for now the message opens in your mail app." });
  }
  return Response.json(r);
}
