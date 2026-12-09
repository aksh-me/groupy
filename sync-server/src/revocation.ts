import type { Hocuspocus } from "@hocuspocus/server";
import { ResetConnection } from "@hocuspocus/common";
import type { SupabaseClient } from "@supabase/supabase-js";
import { can } from "@groupy/shared";
import { authorize } from "./auth";
import type { ConnectionContext } from "./server";

/**
 * Re-checks open connections (optionally only one workspace's). A connection whose access is gone,
 * or whose edit rights changed, is reset: the browser reconnects at once and gets the new answer
 * (refused, or read-only), so nobody keeps editing on a stale permission.
 */
export async function recheckConnections(
  hocuspocus: Hocuspocus<ConnectionContext>,
  admin: SupabaseClient,
  workspaceId?: string,
): Promise<void> {
  for (const [fileId, document] of hocuspocus.documents) {
    for (const connection of document.getConnections()) {
      const context = connection.context;
      if (workspaceId && context.workspaceId !== workspaceId) continue;
      let grant;
      try {
        grant = await authorize(context.token, fileId, admin);
      } catch (error) {
        // Couldn't find out (Supabase hiccup): keep the connection and check again next time.
        console.warn("Access re-check skipped:", (error as Error).message);
        continue;
      }
      if (!grant || can(grant.role, "edit") !== can(context.role, "edit")) {
        connection.close(ResetConnection);
      }
    }
  }
}

/**
 * Listens for membership changes and file deletions (Supabase Realtime), re-checking right away,
 * plus a periodic check every `recheckMs` that catches expired or signed-out logins.
 * Returns a function that stops both.
 */
export function watchAccess(hocuspocus: Hocuspocus<ConnectionContext>, admin: SupabaseClient, recheckMs: number): () => void {
  const report = (error: unknown) => console.error("Access re-check failed:", error);
  const channel = admin
    .channel("groupy-access")
    .on("postgres_changes", { event: "*", schema: "public", table: "memberships" }, (change) => {
      const row = (change.new && "workspace_id" in change.new ? change.new : change.old) as { workspace_id?: string };
      recheckConnections(hocuspocus, admin, row.workspace_id).catch(report);
    })
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "files" }, (change) => {
      const fileId = (change.old as { id?: string }).id;
      if (fileId) hocuspocus.closeConnections(fileId);
    })
    .subscribe();
  const timer = setInterval(() => recheckConnections(hocuspocus, admin).catch(report), recheckMs);
  return () => {
    clearInterval(timer);
    void admin.removeChannel(channel);
  };
}
