"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { COMMENTS_CHANGED } from "@groupy/shared";

const REFRESH_DELAY_MS = 150;

/** An error whose message is written for the person using the app. Any other error gets a general message instead. */
export class UserError extends Error {}

/**
 * Rows of one file (its comments or its versions): loaded on mount and after every sync,
 * and re-read when a teammate's page says something changed.
 * `load` must be stable (useCallback).
 */
export function useLiveRows<Row>(
  load: () => PromiseLike<{ data: unknown; error: unknown }>,
  what: "comments" | "versions",
  provider: HocuspocusProvider | undefined,
  synced: number,
) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Kept apart, so a re-read in the background doesn't wipe the answer to something the person just did.
  const [writeError, setWriteError] = useState<string | null>(null);
  const latest = useRef(0); // drops answers from reads that were overtaken by a newer one
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const read = useCallback(async () => {
    const n = ++latest.current;
    const { data, error } = await load();
    if (n !== latest.current) return;
    if (error) setLoadError(`Couldn't load ${what}. Try again in a moment.`);
    else {
      setRows(data as Row[]);
      setLoadError(null);
    }
    setLoading(false);
  }, [load, what]);

  // On mount and after every (re)sync.
  useEffect(() => {
    // read() only sets state after the database answers, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void read();
  }, [read, synced]);

  // Teammates' pings; pings within the delay share one read.
  // One ping covers comments and versions: both lists are small, so reading both is cheaper than a second message type.
  useEffect(() => {
    if (!provider) return;
    const onStateless = ({ payload }: { payload: string }) => {
      if (payload !== COMMENTS_CHANGED) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void read(), REFRESH_DELAY_MS);
    };
    provider.on("stateless", onStateless);
    return () => {
      provider.off("stateless", onStateless);
      clearTimeout(timer.current);
    };
  }, [provider, read]);

  // Runs a write, then re-reads and pings teammates, even if it failed: part of it may have been saved.
  // Failures become `error`, never exceptions.
  const write = useCallback(
    async <T,>(run: () => Promise<T>, failure: string): Promise<T | null> => {
      setWriteError(null);
      try {
        return await run();
      } catch (e) {
        setWriteError(e instanceof UserError ? e.message : failure);
        return null;
      } finally {
        await read();
        try {
          provider?.sendStateless(COMMENTS_CHANGED);
        } catch {} // a failed ping only delays teammates until their next sync
      }
    },
    [read, provider],
  );

  return { rows, loading, error: writeError ?? loadError, write };
}
