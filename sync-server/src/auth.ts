import type { SupabaseClient } from "@supabase/supabase-js";
import type { Role } from "@groupy/shared";

export type Grant = { userId: string; role: Role; workspaceId: string };

/**
 * "Try again shortly" (Supabase unreachable, server restarting), as opposed to "not allowed".
 * Hocuspocus sends `reason` to the browser, which retries instead of locking the user out.
 */
export class TemporaryError extends Error {
  readonly reason = "temporary";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Decides whether the holder of `token` may open file `fileId`, and with which role.
 * Returns null when the answer is no: bad or expired login, signed-out session, unknown file, not a member.
 * Throws TemporaryError when it can't find out (Supabase down, rate limit).
 * `admin` uses the service-role key, so it sees every row; this function is what keeps outsiders out.
 */
export async function authorize(token: string, fileId: string, admin: SupabaseClient): Promise<Grant | null> {
  if (!token || !UUID.test(fileId)) return null;

  // Asks Supabase Auth itself, so expired tokens and signed-out sessions are refused.
  const { data: auth, error } = await admin.auth.getUser(token);
  if (error) {
    const status = (error as { status?: number }).status ?? 0;
    // A 4xx (except rate limiting) is Supabase saying "this login is no good"; anything else is an outage.
    if (status >= 400 && status < 500 && status !== 429) return null;
    throw new TemporaryError(`Couldn't check the login: ${error.message}`);
  }

  const { data: file, error: fileError } = await admin.from("files").select("workspace_id").eq("id", fileId).maybeSingle();
  if (fileError) throw new TemporaryError(`Couldn't look up file ${fileId}: ${fileError.message}`);
  if (!file) return null;

  const { data: membership, error: memberError } = await admin
    .from("memberships")
    .select("role")
    .eq("workspace_id", file.workspace_id)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (memberError) throw new TemporaryError(`Couldn't look up membership: ${memberError.message}`);
  if (!membership) return null;

  return { userId: auth.user.id, role: membership.role as Role, workspaceId: file.workspace_id as string };
}
