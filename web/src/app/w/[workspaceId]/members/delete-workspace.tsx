"use client";

import { useState } from "react";
import { btn, fieldLabel, input } from "@/components/ui";
import { deleteWorkspace } from "../actions";

/** Deleting is permanent, so the owner must type the workspace's name first. */
export function DeleteWorkspace({ workspaceId, name }: { workspaceId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  if (!open) {
    return (
      <>
        <p className="text-text-2">Deleting the workspace removes every file in it, for everyone.</p>
        <button onClick={() => setOpen(true)} className={`${btn.danger} self-start`}>
          Delete workspace
        </button>
      </>
    );
  }
  return (
    <form action={deleteWorkspace.bind(null, workspaceId)} className="flex max-w-lg flex-col gap-3 rounded-lg border border-danger/40 bg-danger-soft p-5">
      <p className="text-sm text-text">
        This deletes every file in <strong>{name}</strong> for everyone. It can&apos;t be undone.
      </p>
      <label className={fieldLabel}>
        Type the workspace name to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} className={input} />
      </label>
      <div className="flex gap-2">
        <button disabled={typed !== name} className={btn.dangerSolid}>
          Delete forever
        </button>
        <button type="button" onClick={() => setOpen(false)} className={btn.secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}
