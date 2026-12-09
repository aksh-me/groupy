"use client";

import { useState } from "react";
import { deleteWorkspace } from "../actions";

/** Deleting is permanent, so the owner must type the workspace's name first. */
export function DeleteWorkspace({ workspaceId, name }: { workspaceId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="self-start rounded border border-red-600 px-3 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950">
        Delete workspace
      </button>
    );
  }
  return (
    <form action={deleteWorkspace.bind(null, workspaceId)} className="flex flex-col gap-2 rounded border border-red-600 p-4">
      <p className="text-sm">This deletes every file in <strong>{name}</strong> for everyone. It can&apos;t be undone.</p>
      <label className="flex flex-col text-sm">
        Type the workspace name to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} className="rounded border px-2 py-1" />
      </label>
      <div className="flex gap-2">
        <button disabled={typed !== name} className="rounded bg-red-600 px-3 py-1 text-white disabled:opacity-40">Delete forever</button>
        <button type="button" onClick={() => setOpen(false)} className="rounded border px-3 py-1">Cancel</button>
      </div>
    </form>
  );
}
