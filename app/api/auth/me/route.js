import { requireUser } from "@/lib/server/auth";
import { ensureLegacyMigration, listUsers } from "@/lib/server/supabase";

// GET /api/auth/me → { authed, email?, role?, workspaceId?, setupNeeded }
export async function GET(req) {
  await ensureLegacyMigration().catch(() => {});
  const user = await requireUser(req).catch(() => null);
  if (user) {
    return Response.json({ authed: true, setupNeeded: false, email: user.email, role: user.role, workspaceId: user.workspaceId });
  }
  const users = await listUsers().catch(() => []);
  return Response.json({ authed: false, setupNeeded: users.length === 0 });
}
