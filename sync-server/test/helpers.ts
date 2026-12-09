import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import { createServer } from "../src/server";

export { adminClient, createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../../tests/helpers/users";

/** Starts a sync server on a free port. */
export async function startServer(options: { recheckMs?: number } = {}) {
  const server = createServer({
    port: 0,
    supabaseUrl: process.env.SUPABASE_URL!,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
    ...options,
  });
  await server.listen();
  return { server, url: `ws://127.0.0.1:${server.address.port}` };
}

export type Client = {
  doc: Y.Doc;
  provider: HocuspocusProvider;
  status: "authenticated" | "denied";
  scope?: string;
  /** Becomes true whenever the server refuses this client, including on a later reconnect. */
  deniedLater: boolean;
  /** The server's reason for the latest refusal. */
  reason?: string;
  /** How many times the server closed this file on us. */
  closes: number;
};

/** Connects like a browser would, and resolves once the server has accepted (and synced) or refused us. */
export function connect(url: string, fileId: string, token: string, onStateless?: (payload: string) => void): Promise<Client> {
  const doc = new Y.Doc();
  return new Promise((resolve) => {
    const client = { doc, status: "denied", deniedLater: false, closes: 0 } as Client;
    client.provider = new HocuspocusProvider({
      url,
      name: fileId,
      document: doc,
      token,
      onStateless: ({ payload }) => onStateless?.(payload),
      onAuthenticationFailed: ({ reason }) => {
        client.deniedLater = true;
        client.reason = reason;
        resolve(client);
      },
      onSynced: () => {
        client.status = "authenticated";
        client.scope = client.provider.authorizedScope;
        resolve(client);
      },
      onAuthenticated: () => {
        client.scope = client.provider.authorizedScope;
      },
    });
    // When the server closes a file (access changed), ask again: the answer is "refused" or "read-only".
    // The browser does the same (web/src/lib/collab/useCollab.ts).
    client.provider.on("close", () => {
      client.closes++;
      void client.provider.authenticate();
    });
  });
}

/** Polls until `check` is true, or fails after `ms`. */
export async function waitFor(check: () => boolean | Promise<boolean>, ms = 5000): Promise<void> {
  const until = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > until) throw new Error("Timed out waiting");
    await new Promise((r) => setTimeout(r, 50));
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
