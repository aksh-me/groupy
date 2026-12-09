"use client";

import { useEffect, useMemo, useRef } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { LANGUAGE_LABEL, type Language, type Role } from "@groupy/shared";
import { FileIcon } from "@/components/FileIcon";
import { TopBar } from "@/components/TopBar";
import { useCollab, userColor } from "@/lib/collab/useCollab";
import { CodeEditor } from "./CodeEditor";
import { ConnectionBanner } from "./ConnectionBanner";
import { DocEditor } from "./DocEditor";
import { Presence, usePeople } from "./Presence";
import { Receipt } from "./Receipt";
import { ViewOnly } from "./ViewOnly";

type Props = {
  fileId: string;
  workspace: { id: string; name: string };
  name: string;
  kind: "doc" | "code";
  language: Language;
  role: Role;
  canEdit: boolean;
  canInvite: boolean;
  me: { id: string; name: string };
  memberIds: string[];
};

export function LiveFile({ fileId, workspace, name, kind, language, role, canEdit, canInvite, me, memberIds }: Props) {
  const order = memberIds.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `order` stands for memberIds
  const user = useMemo(() => ({ name: me.name, ...userColor(me.id, memberIds) }), [me.id, me.name, order]);
  const { doc, provider, status, readOnly, denied } = useCollab(fileId, user, canEdit);
  const people = usePeople(provider);
  const others = people.filter((p) => !p.you);
  const surface = useRef<HTMLDivElement>(null);
  useCaretLabels(provider, surface);

  return (
    <>
      <TopBar
        title={name}
        parent={{ name: workspace.name, href: `/w/${workspace.id}` }}
        role={role}
        inviteHref={canInvite ? `/w/${workspace.id}/members` : undefined}
      >
        {provider && <Presence people={people} />}
        {provider && <Receipt provider={provider} status={status} others={others} readOnly={readOnly} />}
      </TopBar>
      <ConnectionBanner status={status} denied={denied} readOnly={readOnly} />

      <div ref={surface} className="flex flex-1 flex-col">
      {doc && provider && kind === "doc" && (
        <DocEditor doc={doc} provider={provider} user={user} readOnly={readOnly} workspaceId={workspace.id} label={name} />
      )}
      {doc && provider && kind === "code" && (
        <div className="flex flex-1 flex-col">
          <div className="sticky top-0 z-10 flex h-12 items-center gap-3 border-b border-line bg-white px-4 text-sm sm:px-6">
            <span className="flex items-center gap-2 font-semibold text-text-2">
              <FileIcon kind="code" />
              {LANGUAGE_LABEL[language]}
            </span>
            {readOnly && <ViewOnly />}
          </div>
          <CodeEditor doc={doc} provider={provider} language={language} readOnly={readOnly} label={name} />
        </div>
      )}
      </div>
    </>
  );
}

/**
 * Teammates' name flags show while they move and fade after a few quiet seconds,
 * so they don't sit on top of the line above for good.
 */
function useCaretLabels(provider: HocuspocusProvider | undefined, surface: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const awareness = provider?.awareness;
    if (!awareness) return;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    // A class on the element, not React state: re-rendering the editor while someone types can drop keystrokes.
    const moved = (_: unknown, origin: unknown) => {
      if (origin === "local") return;
      surface.current?.classList.remove("carets-quiet");
      clearTimeout(quiet);
      quiet = setTimeout(() => surface.current?.classList.add("carets-quiet"), 4000);
    };
    awareness.on("change", moved);
    return () => {
      clearTimeout(quiet);
      awareness.off("change", moved);
    };
  }, [provider, surface]);
}
