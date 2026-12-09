"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_COMMENT_LENGTH, type CommentRow, type Thread } from "@groupy/shared";
import { btn, textArea } from "@/components/ui";
import { authorColor } from "@/lib/collab/colors";
import { ago } from "@/lib/time";
import type { useComments } from "./useComments";

export type CommentsApi = ReturnType<typeof useComments>;
/** Who is looking, and how code quotes are set: the same for every card on the page. */
export type Viewer = { meId: string; memberIds: string[]; isOwner: boolean; mono: boolean };

type Props = {
  thread: Thread;
  viewer: Viewer;
  api: CommentsApi;
  active: boolean;
  deleted: boolean;
  resolved?: boolean;
  onSelect: (threadId: string) => void;
};

/** One thread: the quoted text, then its messages as chat bubbles, then a reply box (or Reopen once resolved). */
export function ThreadCard({ thread, viewer, api, active, deleted, resolved = false, onSelect }: Props) {
  const { root, replies } = thread;
  const card = useRef<HTMLElement>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (active) card.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <article
      ref={card}
      onClick={() => onSelect(root.id)}
      className={`rounded-lg border bg-white p-2.5 ${active ? "border-line-strong ring-1 ring-line-strong" : "border-line"}`}
    >
      <Quote
        text={root.quoted_text ?? ""}
        color={authorColor(root.author_id, viewer.meId, viewer.memberIds)}
        mono={viewer.mono}
        deleted={deleted}
        onClick={() => onSelect(root.id)}
      />
      {[root, ...replies].map((row) => (
        <Message key={row.id} row={row} viewer={viewer} api={api} onDelete={row === root ? () => setConfirming(true) : undefined} />
      ))}

      {confirming && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-ground p-2 text-[13px] font-medium text-text">
          <span className="flex-1 basis-full">Delete this thread and its replies?</span>
          <button type="button" className={btn.smallDangerSolid} onClick={() => void api.remove(root.id)}>
            Delete
          </button>
          <button type="button" className={btn.smallSecondary} onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      )}

      {resolved ? (
        <button type="button" className={`${btn.smallSecondary} mt-2`} onClick={() => void api.setResolved(root.id, false)}>
          Reopen
        </button>
      ) : (
        <ReplyBox threadId={root.id} api={api} />
      )}
    </article>
  );
}

export function Quote({ text, color, mono, deleted = false, onClick }: { text: string; color: string; mono: boolean; deleted?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span className={`line-clamp-3 ${mono ? "whitespace-pre-wrap font-mono text-[11.5px]" : "whitespace-pre-line"}`}>“{text}”</span>
      {deleted && <span className="mt-1 inline-block rounded-full bg-warn-soft px-1.5 text-[11px] font-semibold text-warn-text">text was deleted</span>}
    </>
  );
  const look = "mb-1 block w-full border-l-[3px] py-0.5 pl-2 text-left text-xs text-text-2";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${look} rounded-r-sm hover:text-text`} style={{ borderColor: color }}>
      {body}
    </button>
  ) : (
    <div className={look} style={{ borderColor: color }}>
      {body}
    </div>
  );
}

function Message({ row, viewer, api, onDelete }: { row: CommentRow; viewer: Viewer; api: CommentsApi; onDelete?: () => void }) {
  const [editing, setEditing] = useState(false);
  const mine = row.author_id === viewer.meId;
  const former = !mine && (!row.author_id || !viewer.memberIds.includes(row.author_id));
  const color = authorColor(row.author_id, viewer.meId, viewer.memberIds);
  const bubble = mine ? "bg-you-soft" : former ? "bg-ground" : "";

  return (
    <div className={`mt-1.5 flex flex-col gap-0.5 ${mine ? "items-end" : "items-start"}`}>
      <div className="flex items-center gap-1 text-xs text-text-3">
        {former && <span aria-hidden="true" className="size-2 rounded-full bg-on-ink-2" />}
        {mine ? <span>You</span> : <b className="font-bold text-text">{row.author_name}</b>}
        <span aria-hidden="true">·</span>
        <time dateTime={row.created_at} className="tabular-nums">
          {ago(row.created_at)}
        </time>
        {row.edited_at && <span>(edited)</span>}
        {(mine || viewer.isOwner) && (
          <MessageMenu
            onEdit={mine ? () => setEditing(true) : undefined}
            onDelete={onDelete ?? (() => void api.remove(row.id))}
          />
        )}
      </div>
      {editing ? (
        <EditBox row={row} api={api} onDone={() => setEditing(false)} />
      ) : (
        <p
          className={`max-w-[85%] rounded-xl px-2.5 py-1.5 text-[13px] leading-snug wrap-break-word whitespace-pre-wrap text-text ${bubble}`}
          style={bubble ? undefined : { background: `${color}33` }}
        >
          {row.body}
        </p>
      )}
    </div>
  );
}

function MessageMenu({ onEdit, onDelete }: { onEdit?: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const item = "flex h-8 w-full items-center px-3 text-left text-[13px] font-medium text-text hover:bg-ground";
  const pick = (run: () => void) => () => {
    setOpen(false);
    run();
  };
  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label="Message options"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="grid h-5 w-6 place-items-center rounded-md text-sm leading-none text-text-3 hover:bg-ground hover:text-text"
      >
        ⋯
      </button>
      {open && (
        <div className="absolute top-full right-0 z-10 mt-1 w-40 rounded-lg border border-line bg-white py-1 shadow-[0_12px_32px_-12px_rgb(29_26_51/0.45)]">
          {onEdit && (
            <button type="button" className={item} onClick={pick(onEdit)}>
              Edit message
            </button>
          )}
          <button type="button" className={item} onClick={pick(onDelete)}>
            Delete message
          </button>
        </div>
      )}
    </div>
  );
}

/** Enter sends; Shift+Enter makes a new line. A held-down Enter sends once. */
export function enterSends(e: React.KeyboardEvent<HTMLTextAreaElement>) {
  if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
  e.preventDefault();
  if (!e.repeat) e.currentTarget.form?.requestSubmit();
}

/**
 * One send at a time: requestSubmit() fires even while the submit button is disabled, so a second
 * Enter before the first answer would post twice. A ref, because two presses can land in one render.
 */
export function useSend() {
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const send = async (run: () => Promise<void>) => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await run();
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };
  return [busy, send] as const;
}

function EditBox({ row, api, onDone }: { row: CommentRow; api: CommentsApi; onDone: () => void }) {
  const [text, setText] = useState(row.body);
  const [busy, send] = useSend();
  return (
    <form
      className="flex w-full flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        void send(async () => {
          if (await api.edit(row.id, text)) onDone();
        });
      }}
    >
      <textarea
        aria-label="Edit message"
        autoFocus
        value={text}
        maxLength={MAX_COMMENT_LENGTH}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => (e.key === "Escape" ? onDone() : enterSends(e))}
        className={textArea}
      />
      <div className="flex justify-end gap-1.5">
        <button type="button" className={btn.smallSecondary} onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className={btn.smallPrimary} disabled={busy || !text.trim()}>
          Save
        </button>
      </div>
    </form>
  );
}

function ReplyBox({ threadId, api }: { threadId: string; api: CommentsApi }) {
  const [text, setText] = useState("");
  const [busy, send] = useSend();
  return (
    <form
      className="mt-2 flex items-end gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        void send(async () => {
          if (await api.reply(threadId, text)) setText("");
        });
      }}
    >
      <textarea
        aria-label="Reply"
        placeholder="Reply…"
        rows={1}
        value={text}
        maxLength={MAX_COMMENT_LENGTH}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={enterSends}
        className={`${textArea} flex-1`}
      />
      <button type="submit" className={btn.smallSecondary} disabled={busy || !text.trim()}>
        Reply
      </button>
      <button type="button" className={btn.smallSecondary} onClick={() => void api.setResolved(threadId, true)}>
        Resolve
      </button>
    </form>
  );
}
