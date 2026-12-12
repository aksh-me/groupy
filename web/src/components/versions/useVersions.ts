"use client";

import { useCallback, useMemo, useRef } from "react";
import type * as Y from "yjs";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { automaticName, validateName, type VersionRow } from "@groupy/shared";
import { createClient } from "@/lib/supabase/client";
import { applySnapshot, takeSnapshot, type FileKind, type Snapshot } from "@/lib/collab/snapshot";
import { useLiveRows, UserError } from "@/lib/collab/useLiveRows";

const OFFLINE = "You're not connected. Restore works again once you're back online.";
const CHANGED = "The text changed while it was being saved, so nothing was restored. Try again in a moment.";

/** Loads a file's versions (newest first), keeps the list live, and saves and restores them. */
export function useVersions(fileId: string, kind: FileKind, doc: Y.Doc | undefined, provider: HocuspocusProvider | undefined, synced: number) {
  const supabase = useMemo(() => createClient(), []);
  // The list leaves the text out; load() fetches it only for the versions being compared or restored.
  const loadList = useCallback(
    () =>
      supabase
        .from("versions")
        .select("id, name, created_by, author_name, is_automatic, created_at")
        .eq("file_id", fileId)
        .order("created_at", { ascending: false }),
    [supabase, fileId],
  );
  const { rows: list, loading, error, write } = useLiveRows<VersionRow>(loadList, "versions", provider, synced);

  // Saved versions never change, so each one is fetched once.
  const cache = useRef(new Map<string, Snapshot>());
  const load = useCallback(
    async (id: string): Promise<Snapshot> => {
      const known = cache.current.get(id);
      if (known) return known;
      const { data, error } = await supabase.from("versions").select("content, plain_text").eq("id", id).single();
      if (error) throw error;
      cache.current.set(id, data as Snapshot);
      return data as Snapshot;
    },
    [supabase],
  );

  const insert = useCallback(
    async (snapshot: Snapshot, name: string, is_automatic: boolean) => {
      const { error } = await supabase.from("versions").insert({ file_id: fileId, name, is_automatic, ...snapshot });
      if (error) throw error;
    },
    [supabase, fileId],
  );

  const save = useCallback(
    async (name: string) =>
      (await write(async () => {
        // Before the first sync the page is empty, and saving would keep that emptiness.
        if (!doc || synced === 0) throw new UserError("The file is still loading. Try again in a moment.");
        try {
          await insert(takeSnapshot(doc, kind), valid(name), false);
        } catch (e) {
          if ((e as Error).message.includes("versions_size_check")) {
            throw new UserError("This file is too big to save as a version. The limit is 1 MB of text.");
          }
          throw e;
        }
      }, "Couldn't save the version.")) !== null,
    [write, insert, doc, kind, synced],
  );

  const restore = useCallback(
    async (version: VersionRow): Promise<boolean> => {
      if (!doc) return false;
      // First keep the current text as a version of its own, so a restore never loses work.
      const before = await write(async () => {
        const old = await load(version.id).catch(() => {
          throw new UserError("Couldn't load this version. Try again in a moment.");
        });
        if (!provider?.synced) throw new UserError(OFFLINE);
        const current = takeSnapshot(doc, kind);
        await insert(current, automaticName(version.name), true);
        return { old, current };
      }, "Couldn't save the current text first, so nothing was restored.");
      if (!before) return false;
      // Then apply it, unless someone typed in the meantime: their words wouldn't be in the safety copy.
      // Checking and applying happen in one go, with nothing awaited in between.
      const done = await write(async () => {
        if (!provider?.synced || JSON.stringify(takeSnapshot(doc, kind)) !== JSON.stringify(before.current)) throw new UserError(CHANGED);
        applySnapshot(doc, kind, before.old);
      }, "Couldn't restore this version.");
      return done !== null;
    },
    [write, insert, load, doc, kind, provider],
  );

  return { list, loading, error, save, load, restore };
}

/** Trims and checks a name, rethrowing the shared message as a UserError so it reaches the user as written. */
function valid(name: string): string {
  try {
    return validateName(name);
  } catch (e) {
    throw new UserError((e as Error).message);
  }
}

export type VersionsApi = ReturnType<typeof useVersions>;
