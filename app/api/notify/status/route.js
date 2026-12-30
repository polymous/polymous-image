// GET /api/notify/status → which notification channels are connected.
// Returns booleans only — never exposes key values.
export async function GET() {
  return Response.json({
    email: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    whatsapp: Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID),
  });
}
