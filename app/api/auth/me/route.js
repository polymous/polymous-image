import { getSession } from "@/lib/server/auth";
import { getAdminAuth } from "@/lib/server/supabase";

// GET /api/auth/me → { authed, email?, setupNeeded }
export async function GET(req) {
  const admin = await getAdminAuth().catch(() => null);
  if (!admin) return Response.json({ authed: false, setupNeeded: true });
  const session = getSession(req);
  if (session) return Response.json({ authed: true, setupNeeded: false, email: session.email });
  return Response.json({ authed: false, setupNeeded: false });
}
