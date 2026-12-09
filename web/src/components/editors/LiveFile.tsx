"use client";

import { useMemo } from "react";
import type { Language } from "@groupy/shared";
import { useCollab, userColor } from "@/lib/collab/useCollab";
import { CodeEditor } from "./CodeEditor";
import { ConnectionBanner } from "./ConnectionBanner";
import { DocEditor } from "./DocEditor";
import { Presence } from "./Presence";

type Props = {
  fileId: string;
  workspaceId: string;
  name: string;
  kind: "doc" | "code";
  language: Language;
  canEdit: boolean;
  me: { id: string; name: string };
};

export function LiveFile({ fileId, workspaceId, name, kind, language, canEdit, me }: Props) {
  const user = useMemo(() => ({ name: me.name, ...userColor(me.id) }), [me.id, me.name]);
  const { doc, provider, status, readOnly, denied } = useCollab(fileId, user, canEdit);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {provider ? <Presence provider={provider} /> : <span />}
        {readOnly && <span className="rounded bg-neutral-100 px-2 py-0.5 text-sm text-neutral-700">View only</span>}
      </div>
      <ConnectionBanner status={status} denied={denied} />
      {doc && provider && kind === "doc" && (
        <DocEditor doc={doc} provider={provider} user={user} readOnly={readOnly} workspaceId={workspaceId} label={name} />
      )}
      {doc && provider && kind === "code" && (
        <CodeEditor doc={doc} provider={provider} language={language} readOnly={readOnly} label={name} />
      )}
    </div>
  );
}
