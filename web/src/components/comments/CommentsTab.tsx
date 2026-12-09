"use client";

import { useState } from "react";
import { MAX_COMMENT_LENGTH } from "@groupy/shared";
import { btn, errorText, textArea } from "@/components/ui";
import type { Anchor } from "@/lib/collab/anchors";
import { YOU_COLOR } from "@/lib/collab/colors";
import { Quote, ThreadCard, enterSends, type CommentsApi, type Viewer } from "./ThreadCard";

export type Draft = { anchor: Anchor; quote: string };

type Props = {
  api: CommentsApi;
  viewer: Viewer;
  draft: Draft | null;
  onDraftDone: (threadId: string | null) => void;
  active: string | null;
  missing: string[];
  onSelect: (threadId: string) => void;
};

/** The new-comment composer, the open threads (newest first), then the resolved ones folded away. */
export function CommentsTab({ api, viewer, draft, onDraftDone, active, missing, onSelect }: Props) {
  const [showResolved, setShowResolved] = useState(false);
  const { open, resolved, loading, error } = api;
  const card = (t: (typeof open)[number], resolvedFold: boolean) => (
    <ThreadCard
      key={t.root.id}
      thread={t}
      viewer={viewer}
      api={api}
      active={t.root.id === active}
      deleted={!resolvedFold && missing.includes(t.root.id)}
      resolved={resolvedFold}
      onSelect={onSelect}
    />
  );

  return (
    <div className="flex flex-col gap-2.5 p-3">
      {error && (
        <p role="alert" className={`${errorText} text-[13px]`}>
          {error}
        </p>
      )}
      {draft && <Composer key={draft.anchor.start + draft.anchor.end} draft={draft} api={api} mono={viewer.mono} onDone={onDraftDone} />}
      {loading ? (
        <p className="px-1 py-2 text-[13px] text-text-3">Loading comments…</p>
      ) : (
        !draft &&
        open.length + resolved.length === 0 && (
          <p className="px-1 py-2 text-[13px] text-text-2">No comments yet. Select text and press Comment to start one.</p>
        )
      )}
      {open.map((t) => card(t, false))}
      {resolved.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={showResolved}
            onClick={() => setShowResolved(!showResolved)}
            className="self-start rounded-md px-1 py-1 text-[13px] font-medium text-text-3 tabular-nums hover:text-text"
          >
            <span aria-hidden="true">{showResolved ? "▾" : "▸"}</span> {resolved.length} resolved
          </button>
          {showResolved && resolved.map((t) => card(t, true))}
        </>
      )}
    </div>
  );
}

function Composer({ draft, api, mono, onDone }: { draft: Draft; api: CommentsApi; mono: boolean; onDone: (threadId: string | null) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="rounded-lg border border-line-strong bg-white p-2.5 ring-1 ring-line-strong"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        const id = await api.start(draft.anchor, draft.quote, text);
        setBusy(false);
        if (id) onDone(id);
      }}
    >
      <Quote text={draft.quote} color={YOU_COLOR} mono={mono} />
      <textarea
        aria-label="New comment"
        placeholder="Write a comment…"
        autoFocus
        rows={2}
        value={text}
        maxLength={MAX_COMMENT_LENGTH}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => (e.key === "Escape" ? onDone(null) : enterSends(e))}
        className={`${textArea} mt-1.5`}
      />
      <div className="mt-1.5 flex justify-end gap-1.5">
        <button type="button" className={btn.smallSecondary} onClick={() => onDone(null)}>
          Cancel
        </button>
        <button type="submit" className={btn.smallPrimary} disabled={busy || !text.trim()}>
          Comment
        </button>
      </div>
    </form>
  );
}
