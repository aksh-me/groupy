"use client";

import { useCallback, useMemo } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { clipQuote, groupThreads, validateCommentBody, type CommentRow } from "@groupy/shared";
import { createClient } from "@/lib/supabase/client";
import type { Anchor } from "@/lib/collab/anchors";
import { useLiveRows, UserError } from "@/lib/collab/useLiveRows";

/** Loads a file's comments, re-reads them when teammates change them, and exposes the write actions. */
export function useComments(fileId: string, provider: HocuspocusProvider | undefined, synced: number) {
  const supabase = useMemo(() => createClient(), []);
  const load = useCallback(() => supabase.from("comments").select("*").eq("file_id", fileId).order("created_at"), [supabase, fileId]);
  const { rows, loading, error, write } = useLiveRows<CommentRow>(load, "comments", provider, synced);

  const insert = useCallback(
    async (row: Record<string, unknown>) => {
      const { data, error } = await supabase.from("comments").insert({ file_id: fileId, ...row }).select("id").single();
      // The insert trigger raises this when the thread was deleted while the reply was being written.
      if (error?.message.includes("Invalid thread")) throw new UserError("This thread was deleted.");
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

/** Trims and checks a body, rethrowing the shared message as a UserError so it reaches the user as written. */
function valid(body: string): string {
  try {
    return validateCommentBody(body);
  } catch (e) {
    throw new UserError((e as Error).message);
  }
}
