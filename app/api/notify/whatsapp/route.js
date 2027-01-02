// POST /api/notify/whatsapp  { to, message } — sends via Meta WhatsApp
// Cloud API when configured (lib/server/notify.js), otherwise mode:"link"
// so the UI falls back to 1-click wa.me sending.
import { sendWhatsApp } from "@/lib/server/notify";
import { requireUser, unauthorized } from "@/lib/server/auth";

export async function POST(req) {
  if (!(await requireUser(req).catch(() => null))) return unauthorized();
  let body;
  try { body = await req.json(); } catch {
    return Response.json({ ok: false, mode: "error", message: "Invalid JSON body" }, { status: 400 });
  }
  const r = await sendWhatsApp(body || {});
  if (r.mode === "link") {
    return Response.json({ ...r, message: "WhatsApp Cloud API not connected. Add WHATSAPP_TOKEN and WHATSAPP_PHONE_ID on Vercel for automatic sending — 1-click wa.me works right now." });
  }
  return Response.json(r);
}
