"use client";

import { useActionState, useState } from "react";
import { FileIcon } from "@/components/FileIcon";
import { btn, errorText, fieldLabel, input } from "@/components/ui";
import { createFile, deleteFile, renameFile, type FormState } from "./file-actions";

export function NewFileForm({ workspaceId }: { workspaceId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createFile.bind(null, workspaceId), { error: null });
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className={`${fieldLabel} min-w-0 flex-1 basis-56`}>
        File name
        <input name="name" required placeholder="report or main.py" className={input} />
      </label>
      <button name="kind" value="doc" disabled={pending} className={btn.primary}>
        <FileIcon kind="doc" />
        New document
      </button>
      <button name="kind" value="code" disabled={pending} className={btn.secondary}>
        <FileIcon kind="code" />
        New code file
      </button>
      {state.error && <p className={`w-full ${errorText}`}>{state.error}</p>}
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
  if (!open) {
    return (
      <button aria-label={`Rename ${name}`} onClick={() => setOpen(true)} className={btn.smallSecondary}>
        Rename
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-1">
      <input name="name" defaultValue={name} autoFocus aria-label={`New name for ${name}`} className={`${input} h-8 w-48`} />
      <button disabled={pending} className={`${btn.primary} h-8 px-3 text-[13px]`}>
        Save name
      </button>
      <button type="button" onClick={() => setOpen(false)} className={btn.smallSecondary}>
        Cancel
      </button>
      {state.error && <span className={`w-full ${errorText}`}>{state.error}</span>}
    </form>
  );
}

export function DeleteFile({ workspaceId, fileId, name }: { workspaceId: string; fileId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button aria-label={`Delete ${name}`} onClick={() => setConfirming(true)} className={btn.smallDanger}>
        Delete
      </button>
    );
  }
  return (
    <form action={deleteFile.bind(null, workspaceId, fileId)} className="flex flex-wrap items-center gap-2 rounded-md bg-danger-soft py-1 pr-1 pl-3 text-sm">
      <span className="font-medium text-danger">Delete {name}? This can&apos;t be undone.</span>
      <button className={btn.smallDangerSolid}>Delete forever</button>
      <button type="button" onClick={() => setConfirming(false)} className={btn.smallSecondary}>
        Cancel
      </button>
    </form>
  );
}
