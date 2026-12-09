"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { COMMENTS_CHANGED, clipQuote, groupThreads, validateCommentBody, type CommentRow } from "@groupy/shared";
import { createClient } from "@/lib/supabase/client";
import type { Anchor } from "@/lib/collab/anchors";

const REFRESH_DELAY_MS = 150;

/** Loads a file's comments, re-reads them when teammates change them, and exposes the write actions. */
export function useComments(fileId: string, provider: HocuspocusProvider | undefined, synced: number) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<CommentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0); // drops answers from reads that were overtaken by a newer one
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const read = useCallback(async () => {
    const n = ++latest.current;
    const { data, error } = await supabase.from("comments").select("*").eq("file_id", fileId).order("created_at");
    if (n !== latest.current) return;
    if (error) setError("Couldn't load comments. Try again in a moment.");
    else {
      setRows(data as CommentRow[]);
      setError(null);
    }
    setLoading(false);
  }, [supabase, fileId]);

  // On mount and after every (re)sync.
  useEffect(() => {
    // read() only sets state after the database answers, not synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void read();
  }, [read, synced]);

  // Teammates' pings; pings within the delay share one read.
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

  // Runs a write; on success re-reads and pings teammates. Failures become `error`, never exceptions.
  const write = useCallback(
    async <T,>(run: () => Promise<T>, failure: string): Promise<T | null> => {
      setError(null);
      try {
        const result = await run();
        await read();
        try {
          provider?.sendStateless(COMMENTS_CHANGED);
        } catch {} // the write is saved; a failed ping only delays teammates until their next sync
        return result;
      } catch (e) {
        // Our own validation messages are user-facing; database errors get plain words.
        const raw = (e as { message?: string } | null)?.message ?? "";
        // The insert trigger raises this when the thread was deleted while the reply was being written.
        setError(e instanceof ValidationError ? e.message : raw.includes("Invalid thread") ? "This thread was deleted." : failure);
        return null;
      }
    },
    [read, provider],
  );

  const insert = useCallback(
    async (row: Record<string, unknown>) => {
      const { data, error } = await supabase.from("comments").insert({ file_id: fileId, ...row }).select("id").single();
      if (error) throw error;
      return (data as { id: string }).id;
    },
    [supabase, fileId],
  );

  const start = useCallback(
    (anchor: Anchor, quote: string, body: string) =>
      write(async () => insert({ body: valid(body), anchor_start: anchor.start, anchor_end: anchor.end, quoted_text: clipQuote(quote) }), "Couldn't post the comment."),
    [write, insert],
  );

  const reply = useCallback(
    async (threadId: string, body: string) =>
      (await write(async () => insert({ thread_id: threadId, body: valid(body) }), "Couldn't post the reply.")) !== null,
    [write, insert],
  );

  // A row that's already gone returns no error, which counts as success: someone else got there first.
  const edit = useCallback(
    async (id: string, body: string) =>
      (await write(async () => {
        const { error } = await supabase.from("comments").update({ body: valid(body) }).eq("id", id);
        if (error) throw error;
      }, "Couldn't save the change.")) !== null,
    [write, supabase],
  );

  const remove = useCallback(
    async (id: string) =>
      (await write(async () => {
        const { error } = await supabase.from("comments").delete().eq("id", id);
        if (error) throw error;
      }, "Couldn't delete the comment.")) !== null,
    [write, supabase],
  );

  const setResolved = useCallback(
    async (threadId: string, resolved: boolean) =>
      (await write(async () => {
        const { error } = await supabase.rpc("set_thread_resolved", { p_thread: threadId, p_resolved: resolved });
        if (error) throw error;
      }, "Couldn't update the thread.")) !== null,
    [write, supabase],
  );

  const threads = useMemo(() => groupThreads(rows), [rows]);

  return { ...threads, loading, error, start, reply, edit, remove, setResolved };
}

class ValidationError extends Error {}

/** Trims and checks a body, rethrowing the shared message as a ValidationError so it reaches the user as written. */
function valid(body: string): string {
  try {
    return validateCommentBody(body);
  } catch (e) {
    throw new ValidationError((e as Error).message);
  }
}
