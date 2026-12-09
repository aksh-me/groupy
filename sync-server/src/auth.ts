import type { SupabaseClient } from "@supabase/supabase-js";
import type { Role } from "@groupy/shared";

export type Grant = { userId: string; role: Role; workspaceId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Decides whether the holder of `token` may open file `fileId`, and with which role.
 * Returns null for anything wrong: bad or expired login, signed-out session, unknown file, not a member.
 * `admin` uses the service-role key, so it sees every row; this function is what keeps outsiders out.
 */
export async function authorize(token: string, fileId: string, admin: SupabaseClient): Promise<Grant | null> {
  if (!token || !UUID.test(fileId)) return null;

  // Asks Supabase Auth itself, so expired tokens and signed-out sessions are refused.
  const { data: auth, error } = await admin.auth.getUser(token);
  if (error || !auth.user) return null;

  const { data: file } = await admin.from("files").select("workspace_id").eq("id", fileId).maybeSingle();
  if (!file) return null;

  const { data: membership } = await admin
    .from("memberships")
    .select("role")
    .eq("workspace_id", file.workspace_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (!membership) return null;

  return { userId: auth.user.id, role: membership.role as Role, workspaceId: file.workspace_id as string };
}
