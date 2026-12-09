"use client";

import { useActionState } from "react";
import { btn, errorText, fieldLabel, input } from "@/components/ui";
import { createWorkspace, type FormState } from "./actions";

export function CreateWorkspaceForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createWorkspace, { error: null });
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className={`${fieldLabel} min-w-0 flex-1 basis-64`}>
        Workspace name
        <input name="name" required placeholder="COMP 6905 Group Project" className={input} />
      </label>
      <button disabled={pending} className={btn.primary}>
        Create workspace
      </button>
      {state.error && <p className={`w-full ${errorText}`}>{state.error}</p>}
    </form>
  );
}
