import type { Duplex } from "node:stream";
import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import { createClient } from "@supabase/supabase-js";
import { ResetConnection } from "@hocuspocus/common";
import { can, COMMENTS_CHANGED } from "@groupy/shared";
import { authorize, TemporaryError, type Grant } from "./auth";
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
  // WebSockets outlive httpServer.close(), so shutdown closes them itself; browsers then reconnect elsewhere.
  const sockets = new Set<Duplex>();
  const server = new Server<ConnectionContext>({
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
      for (const socket of sockets) socket.destroy();
    },
    async onAuthenticate({ token, documentName, connectionConfig, instance }) {
      // While shutting down, editors re-joining on their still-open sockets would load the file again
      // and keep this old server alive. Turn them away; they reconnect to the new server.
      if (instance.isShuttingDown) throw new TemporaryError("The server is restarting");
      const grant = await authorize(token, documentName, admin);
      if (!grant) throw new Error("Not allowed to open this file");
      connectionConfig.readOnly = !can(grant.role, "edit");
      return { ...grant, token };
    },
    // A "comments changed" ping is passed on to everyone else in the file; anything else is ignored.
    async onStateless({ payload, document, connection }) {
      if (payload === COMMENTS_CHANGED) document.broadcastStateless(payload, (c) => c !== connection);
    },
    // The browser sends a renewed login every hour. Keep it if it is the same person, so the periodic check passes.
    async onTokenSync({ token, connection, documentName }) {
      try {
        const grant = await authorize(token, documentName, admin);
        if (grant?.userId === connection.context.userId) connection.context.token = token;
        else connection.close(ResetConnection);
      } catch (error) {
        // A hiccup talking to Supabase keeps the old token; the next renewal will try again.
        if (!(error instanceof TemporaryError)) throw error;
      }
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
  server.httpServer.on("upgrade", (_request, socket: Duplex) => {
    sockets.add(socket);
    socket.once("close", () => sockets.delete(socket));
  });
  return server;
}
