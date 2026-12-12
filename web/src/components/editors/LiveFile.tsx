"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { LANGUAGE_LABEL, type Language, type Role } from "@groupy/shared";
import { FileIcon } from "@/components/FileIcon";
import { TopBar } from "@/components/TopBar";
import { CommentsTab, type Draft } from "@/components/comments/CommentsTab";
import { FilePanel, PANEL_ID, type PanelTab } from "@/components/comments/FilePanel";
import { useComments } from "@/components/comments/useComments";
import { useVersions } from "@/components/versions/useVersions";
import { VersionsTab } from "@/components/versions/VersionsTab";
import type { Anchor } from "@/lib/collab/anchors";
import { authorColor } from "@/lib/collab/colors";
import { useCollab, userColor } from "@/lib/collab/useCollab";
import { CodeEditor } from "./CodeEditor";
import { ConnectionBanner } from "./ConnectionBanner";
import { DocEditor } from "./DocEditor";
import { Presence, usePeople } from "./Presence";
import { Receipt } from "./Receipt";
import { ViewOnly } from "./ViewOnly";
import type { CommentMark } from "./comment-highlights";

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
  const { doc, provider, status, readOnly, denied, synced } = useCollab(fileId, user, canEdit);
  const people = usePeople(provider);
  const others = people.filter((p) => !p.you);
  const surface = useRef<HTMLDivElement>(null);
  useCaretLabels(provider, surface);

  const comments = useComments(fileId, provider, synced);
  const versions = useVersions(fileId, kind, doc, provider, synced);
  const [active, setActive] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [tab, setTab] = useState<PanelTab>("comments");
  // Open by default on wide screens until the user toggles it.
  const wide = useSyncExternalStore(subscribeWide, () => matchMedia(WIDE).matches, () => false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const panelOpen = choice ?? wide;

  // Stable, so the memoised editors don't re-render while people type.
  const marks = useMemo<CommentMark[]>(
    () =>
      comments.open.flatMap(({ root }) =>
        root.anchor_start && root.anchor_end
          ? [{ threadId: root.id, anchor: { start: root.anchor_start, end: root.anchor_end }, color: authorColor(root.author_id, me.id, memberIds), active: root.id === active }]
          : [],
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `order` stands for memberIds
    [comments.open, active, me.id, order],
  );
  const showThread = useCallback((threadId: string) => {
    setActive(threadId);
    setTab("comments");
    setChoice(true);
  }, []);
  const startComment = useCallback((anchor: Anchor, quote: string) => {
    setDraft({ anchor, quote });
    setActive(null);
    setTab("comments");
    setChoice(true);
  }, []);
  const onMissing = useCallback((ids: string[]) => setMissing((prev) => (prev.join() === ids.join() ? prev : ids)), []);
  const draftDone = useCallback((threadId: string | null) => {
    setDraft(null);
    if (threadId) setActive(threadId);
  }, []);
  const editorProps = { marks, onOpenThread: showThread, onComment: startComment, onMissing };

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
        <button
          type="button"
          aria-expanded={panelOpen}
          aria-controls={PANEL_ID}
          onClick={() => setChoice(!panelOpen)}
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-semibold text-on-ink-2 hover:bg-ink-2 hover:text-on-ink aria-expanded:bg-ink-2 aria-expanded:text-on-ink"
        >
          <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
            <path d="M2.5 3.5h11v7.5H7l-3 2.5V11H2.5z" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
          </svg>
          <span className="sr-only sm:not-sr-only">Comments</span>
          <span className="tabular-nums">{comments.open.length}</span>
        </button>
      </TopBar>
      <ConnectionBanner status={status} denied={denied} readOnly={readOnly} />

      <div className="flex flex-1">
        <div ref={surface} className="flex min-w-0 flex-1 flex-col">
          {doc && provider && kind === "doc" && (
            <DocEditor doc={doc} provider={provider} user={user} readOnly={readOnly} workspaceId={workspace.id} label={name} {...editorProps} />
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
              <CodeEditor doc={doc} provider={provider} language={language} readOnly={readOnly} label={name} {...editorProps} />
            </div>
          )}
        </div>
        {panelOpen && (
          <FilePanel tab={tab} onTab={setTab} openCount={comments.open.length} onClose={() => setChoice(false)}>
            {tab === "comments" ? (
              <CommentsTab
                api={comments}
                viewer={{ meId: me.id, memberIds, isOwner: role === "owner", mono: kind === "code" }}
                draft={draft}
                onDraftDone={draftDone}
                active={active}
                // Before the first sync every anchor looks deleted.
                missing={synced ? missing : []}
                onSelect={setActive}
              />
            ) : (
              <VersionsTab api={versions} viewer={{ meId: me.id, memberIds }} canEdit={!readOnly} ready={synced > 0} comparing={[]} onCompare={() => {}} />
            )}
          </FilePanel>
        )}
      </div>
    </>
  );
}

const WIDE = "(min-width: 1280px)";
function subscribeWide(change: () => void) {
  const query = matchMedia(WIDE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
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
