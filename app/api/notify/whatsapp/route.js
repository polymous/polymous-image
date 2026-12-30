// POST /api/notify/whatsapp  { to, message }
// Sends a real WhatsApp message via the Meta WhatsApp Cloud API when
// WHATSAPP_TOKEN + WHATSAPP_PHONE_ID are set (see .env.example).
// Otherwise returns mode:"link" — the UI then opens wa.me with the
// message pre-filled (1-click sending, no setup needed).
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, mode: "error", message: "Invalid JSON body" }, { status: 400 });
  }

  const { message } = body || {};
  const to = String(body?.to || "").replace(/\D/g, "");
  if (!to) return Response.json({ ok: false, mode: "error", message: "A WhatsApp number is required" }, { status: 400 });
  if (!message) return Response.json({ ok: false, mode: "error", message: "Message text is required" }, { status: 400 });

  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  if (!token || !phoneId) {
    return Response.json({
      ok: false,
      mode: "link",
      message: "WhatsApp Cloud API not connected. Add WHATSAPP_TOKEN and WHATSAPP_PHONE_ID on Vercel for automatic sending — 1-click wa.me works right now.",
    });
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: String(message) },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || `Meta API error (${res.status})`;
      return Response.json({ ok: false, mode: "error", message: msg });
    }
    return Response.json({ ok: true, mode: "meta", id: data?.messages?.[0]?.id || null });
  } catch (e) {
    return Response.json({ ok: false, mode: "error", message: String(e?.message || e) });
  }
}
