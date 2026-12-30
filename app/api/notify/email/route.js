// POST /api/notify/email  { to, subject, text }
// Sends a real email via Resend when RESEND_API_KEY + EMAIL_FROM are set
// (see .env.example). Otherwise returns mode:"demo" so the UI can fall
// back to the mail app (mailto:) — the app always works, keys make it automatic.
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, mode: "error", message: "Invalid JSON body" }, { status: 400 });
  }

  const { to, subject, text } = body || {};
  if (!to || !String(to).includes("@")) {
    return Response.json({ ok: false, mode: "error", message: "A valid recipient email is required" }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    return Response.json({
      ok: false,
      mode: "demo",
      message: "Email provider not connected yet. Add RESEND_API_KEY and EMAIL_FROM on Vercel to send automatically — for now the message opens in your mail app.",
    });
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject: subject || "(no subject)", text: text || "" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return Response.json({ ok: false, mode: "error", message: data.message || `Resend error (${res.status})` });
    }
    return Response.json({ ok: true, mode: "resend", id: data.id || null });
  } catch (e) {
    return Response.json({ ok: false, mode: "error", message: String(e?.message || e) });
  }
}
