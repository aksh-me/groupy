"use client";

import { useActionState } from "react";
import { createWorkspace, type FormState } from "./actions";

export function CreateWorkspaceForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createWorkspace, { error: null });
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col text-sm">
        Workspace name
        <input name="name" required maxLength={100} placeholder="COMP 6905 Group Project" className="w-72 rounded border px-2 py-1" />
      </label>
      <button disabled={pending} className="rounded bg-neutral-900 px-3 py-1.5 text-white disabled:opacity-50 dark:bg-white dark:text-neutral-900">
        Create workspace
      </button>
      {state.error && <p className="w-full text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
