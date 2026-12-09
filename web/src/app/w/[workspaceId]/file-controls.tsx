"use client";

import { useActionState, useState } from "react";
import { createFile, deleteFile, renameFile, type FormState } from "./file-actions";

const small = "rounded border px-2 py-0.5 text-sm";

export function NewFileForm({ workspaceId }: { workspaceId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createFile.bind(null, workspaceId), { error: null });
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col text-sm">
        File name
        <input name="name" required maxLength={100} placeholder="report or main.py" className="w-64 rounded border px-2 py-1" />
      </label>
      <button name="kind" value="doc" disabled={pending} className={small}>New document</button>
      <button name="kind" value="code" disabled={pending} className={small}>New code file</button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}

export function RenameFile({ workspaceId, fileId, kind, name }: { workspaceId: string; fileId: string; kind: "doc" | "code"; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (prev, form) => {
      const result = await renameFile(workspaceId, fileId, kind, prev, form);
      if (!result.error) setOpen(false);
      return result;
    },
    { error: null },
  );
  if (!open) return <button aria-label={`Rename ${name}`} onClick={() => setOpen(true)} className={small}>Rename</button>;
  return (
    <form action={action} className="flex items-center gap-1">
      <input name="name" defaultValue={name} aria-label={`New name for ${name}`} maxLength={100} className="rounded border px-2 py-0.5 text-sm" />
      <button disabled={pending} className={small}>Save name</button>
      <button type="button" onClick={() => setOpen(false)} className={small}>Cancel</button>
      {state.error && <span className="text-sm text-red-600">{state.error}</span>}
    </form>
  );
}

export function DeleteFile({ workspaceId, fileId, name }: { workspaceId: string; fileId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return <button aria-label={`Delete ${name}`} onClick={() => setConfirming(true)} className={`${small} text-red-600`}>Delete</button>;
  }
  return (
    <form action={deleteFile.bind(null, workspaceId, fileId)} className="flex items-center gap-1 text-sm">
      <span>Delete {name}? This can&apos;t be undone.</span>
      <button className="rounded bg-red-600 px-2 py-0.5 text-white">Delete forever</button>
      <button type="button" onClick={() => setConfirming(false)} className={small}>Cancel</button>
    </form>
  );
}
