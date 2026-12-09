"use client";

import { useEffect, useState } from "react";
import * as Y from "yjs";
import { HocuspocusProvider, WebSocketStatus } from "@hocuspocus/provider";
import { createClient } from "@/lib/supabase/client";

export { userColor } from "./colors";

export const SYNC_URL = process.env.NEXT_PUBLIC_SYNC_URL ?? "ws://127.0.0.1:1234";

export type CollabUser = { name: string; color: string; colorLight: string };
export type CollabStatus = "connecting" | "connected" | "disconnected";

/**
 * Connects one file to the sync server. Edits made while disconnected stay in `doc`
 * and are sent once the connection is back.
 * `canEdit` comes from the page (the role it loaded); the server's answer replaces it once it arrives.
 */
export function useCollab(fileId: string, user: CollabUser, canEdit: boolean) {
  const [session, setSession] = useState<{ doc: Y.Doc; provider: HocuspocusProvider } | null>(null);
  const [status, setStatus] = useState<CollabStatus>("connecting");
  const [scope, setScope] = useState<string | undefined>();
  const [denied, setDenied] = useState(false);
  const [joined, setJoined] = useState(false);
  const [synced, setSynced] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    const doc = new Y.Doc();
    let retry: ReturnType<typeof setTimeout> | undefined;
    const socketUp = () => provider.configuration.websocketProvider.status === WebSocketStatus.Connected;
    const provider: HocuspocusProvider = new HocuspocusProvider({
      url: SYNC_URL,
      name: fileId,
      document: doc,
      // A function, so every reconnect sends a fresh login token.
      token: async () => (await supabase.auth.getSession()).data.session?.access_token ?? "",
      onStatus: ({ status }) => {
        setStatus(status as CollabStatus);
        if (status !== WebSocketStatus.Connected) setJoined(false);
      },
      onAuthenticated: () => {
        setScope(provider.authorizedScope);
        setDenied(false);
        setJoined(true);
      },
      // Counts every (re)sync so the page can re-read data the sync server doesn't hold.
      onSynced: () => setSynced((n) => n + 1),
      onAuthenticationFailed: ({ reason }) => {
        setJoined(false);
        if (reason !== "temporary") return setDenied(true);
        // The server couldn't decide (Supabase hiccup, restarting): keep the editor and ask again shortly.
        // shortcut: fixed 3 s retry, no backoff; fine while the server's refusal is cheap.
        clearTimeout(retry);
        retry = setTimeout(() => {
          if (socketUp()) void provider.authenticate();
        }, 3000);
      },
    });
    // The server closes a file when someone's access changes; ask again to get the new answer.
    // (A dropped socket reconnects on its own, so only re-ask while the socket is still up.)
    provider.on("close", () => {
      setJoined(false);
      if (socketUp()) void provider.authenticate();
    });
    // Send the renewed login to the open socket instead of reconnecting.
    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "TOKEN_REFRESHED") void provider.sendToken();
    });
    provider.setAwarenessField("user", user);
    // The provider opens a socket, so it has to be created in an effect and then handed to render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSession({ doc, provider });
    return () => {
      clearTimeout(retry);
      authSub.subscription.unsubscribe();
      provider.destroy();
      doc.destroy();
    };
  }, [fileId, user]);

  const readOnly = denied || (scope ? scope === "readonly" : !canEdit);
  // "connected" only once the server has let us into the file, not merely when the socket is open.
  return { ...session, status: joined ? status : status === "connected" ? "connecting" : status, readOnly, denied, synced };
}
