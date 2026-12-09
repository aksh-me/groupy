import { cache } from "react";
import type { Role } from "@groupy/shared";
import { createClient } from "@/lib/supabase/server";

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", editor: "Editor", viewer: "Viewer" };

export type WorkspaceContext = { userId: string; workspace: { id: string; name: string }; role: Role };

/**
 * The signed-in user's view of one workspace, or null if it doesn't exist or they aren't a member.
 * (The database's rules decide; an outsider simply gets no rows back.) Cached per request.
 */
export const getWorkspaceContext = cache(async (workspaceId: string): Promise<WorkspaceContext | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data } = await supabase
    .from("memberships")
    .select("role, workspaces(id, name)")
    .eq("workspace_id", workspaceId)
    .eq("user_id", auth.user.id)
    .maybeSingle();
  const workspace = data?.workspaces as unknown as { id: string; name: string } | null;
  if (!data || !workspace) return null;
  return { userId: auth.user.id, workspace, role: data.role as Role };
});
