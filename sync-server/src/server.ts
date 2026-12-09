import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import { createClient } from "@supabase/supabase-js";
import { can } from "@groupy/shared";
import { authorize, type Grant } from "./auth";
import { loadState, saveState } from "./persistence";
import { watchAccess } from "./revocation";

export type ServerOptions = {
  port: number;
  supabaseUrl: string;
  serviceRoleKey: string;
  /** How often open connections are re-checked (token expiry, removed members). */
  recheckMs?: number;
};

/** What the server remembers about each open connection. */
export type ConnectionContext = Grant & { token: string };

/**
 * The live-editing server. Each file is one Yjs document whose name is the file's id.
 * Every connection must present a Supabase login token; viewers get a read-only connection,
 * which means the server ignores any edits they send (not just a greyed-out button).
 */
export function createServer(options: ServerOptions): Server<ConnectionContext> {
  const admin = createClient(options.supabaseUrl, options.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let stopWatching = () => {};
  return new Server<ConnectionContext>({
    port: options.port,
    quiet: true,
    // Save 2 s after typing pauses, and at least every 10 s while people keep typing.
    debounce: 2000,
    maxDebounce: 10_000,
    async onListen({ instance }) {
      stopWatching = watchAccess(instance, admin, options.recheckMs ?? 60_000);
    },
    async onDestroy() {
      stopWatching();
    },
    async onAuthenticate({ token, documentName, connectionConfig }) {
      const grant = await authorize(token, documentName, admin);
      if (!grant) throw new Error("Not allowed to open this file");
      connectionConfig.readOnly = !can(grant.role, "edit");
      return { ...grant, token };
    },
    async onLoadDocument({ documentName, document }) {
      const state = await loadState(admin, documentName);
      if (state) Y.applyUpdate(document, state);
      return document;
    },
    async onStoreDocument({ documentName, document }) {
      await saveState(admin, documentName, Y.encodeStateAsUpdate(document));
    },
  });
}
