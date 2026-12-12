"use client";

import { useEffect, useMemo, useState } from "react";
import type * as Y from "yjs";
import { compareTexts, type DiffBlock, type DiffRow, type VersionRow } from "@groupy/shared";
import { btn, errorText, select } from "@/components/ui";
import { takeSnapshot, type FileKind } from "@/lib/collab/snapshot";
import { ago } from "@/lib/time";
import type { VersionsApi } from "./useVersions";

const LIVE_DELAY_MS = 300;

type Props = {
  doc: Y.Doc;
  kind: FileKind;
  /** The file has loaded at least once, so its current text is real. */
  ready: boolean;
  list: VersionRow[];
  load: VersionsApi["load"];
  /** The older side, a version id. */
  left: string;
  /** The newer side: a version id, or null for the current text. */
  right: string | null;
  onRight: (id: string | null) => void;
  onClose: () => void;
  ref: React.Ref<HTMLElement>;
};

/** Two versions of the file, older to newer: removed lines red, added lines green. Takes the editor's place. */
export function Comparison({ doc, kind, ready, list, load, left, right, onRight, onClose, ref }: Props) {
  const [attempt, setAttempt] = useState(0);
  const older = useVersionText(load, left, attempt);
  const saved = useVersionText(load, right, attempt);
  const current = useCurrentText(doc, kind);
  const newer = right ? saved : ready ? current : undefined;
  const diff = useMemo(() => (typeof older === "string" && typeof newer === "string" ? compareTexts(older, newer) : null), [older, newer]);

  const index = list.findIndex((v) => v.id === left);
  return (
    // Takes the keyboard focus when it opens; it isn't a control, so it shows no ring.
    <section ref={ref} tabIndex={-1} aria-label="Comparison" className="flex flex-1 flex-col outline-none">
      <div className="sticky top-0 z-10 flex min-h-12 flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-line bg-white px-4 py-2 text-[13px] sm:px-6">
        <span className="max-w-48 truncate font-semibold text-text" title={list[index]?.name}>
          {list[index]?.name}
        </span>
        <span aria-hidden="true" className="text-text-3">
          →
        </span>
        <select
          aria-label="Compare with"
          value={right ?? ""}
          onChange={(e) => onRight(e.target.value || null)}
          className={`${select} max-w-52 font-semibold`}
        >
          <option value="">Current text</option>
          {list.slice(0, Math.max(0, index)).map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} · {ago(v.created_at)}
            </option>
          ))}
        </select>
        {diff && (
          <span className="flex gap-2 font-semibold tabular-nums">
            <span className="text-diff-add-text">
              +{diff.added}
              <span className="sr-only"> added</span>
            </span>
            <span className="text-diff-del-text">
              −{diff.removed}
              <span className="sr-only"> removed</span>
            </span>
          </span>
        )}
        <button type="button" className={`${btn.smallSecondary} ml-auto`} onClick={onClose}>
          Back to editing
        </button>
      </div>

      <div className="px-2 py-4 sm:px-6 sm:py-6">
        {older === null || newer === null ? (
          <div role="alert" className={`${errorText} flex flex-wrap items-center gap-3 px-2`}>
            Couldn&apos;t load this version.
            <button
              type="button"
              className={btn.smallSecondary}
              onClick={(e) => {
                e.currentTarget.closest("section")?.focus(); // this button is about to go
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : !diff ? (
          <p className="px-2 text-sm text-text-3">Loading the comparison…</p>
        ) : diff.added + diff.removed === 0 ? (
          <p className="px-2 text-sm text-text-2">
            The text is the same.{kind === "doc" && " Formatting, links and swapped images aren't compared."}
          </p>
        ) : (
          // A new pair starts with its unchanged stretches folded again.
          <Diff key={`${left} ${right}`} blocks={diff.blocks} mono={kind === "code"} />
        )}
      </div>
    </section>
  );
}

function Diff({ blocks, mono }: { blocks: DiffBlock[]; mono: boolean }) {
  // Opened folds, by their first line's number on the older side: that side never changes while teammates type.
  const [opened, setOpened] = useState<number[]>([]);
  // shortcut: every changed line is drawn at once; draw only the visible ones if files of many thousand changed lines feel slow.
  return (
    <div
      className={`mx-auto w-full max-w-[1100px] overflow-hidden rounded border border-line bg-white text-[13px] leading-[1.6] text-text ${mono ? "font-mono" : ""}`}
    >
      {blocks.map((block, i) => {
        const first = block.rows[0]?.oldNo ?? 0;
        const open = !block.folded || opened.includes(first);
        return (
          <div key={block.folded ? `fold-${first}` : i}>
            {block.folded && (
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpened(open ? opened.filter((n) => n !== first) : [...opened, first])}
                className="block w-full border-y border-line bg-ground px-3 py-1 text-left font-sans text-xs font-medium text-text-3 hover:text-text"
              >
                ⋯ {block.rows.length} unchanged lines ({open ? "hide" : "show"})
              </button>
            )}
            {open && block.rows.map((row) => <Line key={`${row.oldNo ?? ""}-${row.newNo ?? ""}`} row={row} />)}
          </div>
        );
      })}
    </div>
  );
}

const LOOK = {
  same: { row: "", sign: " ", signColor: "", mark: "", spoken: "" },
  del: { row: "bg-diff-del", sign: "−", signColor: "text-diff-del-text", mark: "bg-diff-del-word", spoken: "Removed: " },
  add: { row: "bg-diff-add", sign: "+", signColor: "text-diff-add-text", mark: "bg-diff-add-word", spoken: "Added: " },
} as const;

function Line({ row }: { row: DiffRow }) {
  const look = LOOK[row.kind];
  const number = "hidden w-9 shrink-0 text-right text-xs leading-[inherit] text-text-3 tabular-nums select-none sm:block";
  return (
    <div data-diff={row.kind} className={`flex gap-2.5 px-3 py-0.5 ${look.row}`}>
      <span aria-hidden="true" className={number}>
        {row.oldNo}
      </span>
      <span aria-hidden="true" className={number}>
        {row.newNo}
      </span>
      <span aria-hidden="true" className={`w-3 shrink-0 font-mono font-semibold whitespace-pre select-none ${look.signColor}`}>
        {look.sign}
      </span>
      {look.spoken && <span className="sr-only">{look.spoken}</span>}
      <span className="min-w-0 flex-1 wrap-break-word whitespace-pre-wrap">
        {row.parts.map((part, i) =>
          part.changed ? (
            <mark key={i} className={`rounded-[3px] text-inherit ${look.mark}`}>
              {part.text}
            </mark>
          ) : (
            part.text
          ),
        )}
      </span>
    </div>
  );
}

/** A saved version's text: undefined while loading, null if it couldn't be loaded. Answers for another version are ignored. */
function useVersionText(load: VersionsApi["load"], id: string | null, attempt: number): string | null | undefined {
  const [loaded, setLoaded] = useState<{ id: string; text: string | null } | null>(null);
  useEffect(() => {
    if (!id) return;
    let stale = false;
    load(id).then(
      (version) => !stale && setLoaded({ id, text: version.plain_text }),
      () => !stale && setLoaded({ id, text: null }),
    );
    return () => {
      stale = true;
    };
  }, [load, id, attempt]);
  return loaded && loaded.id === id ? loaded.text : undefined;
}

/** The live file's text, re-read shortly after the last change so a typing teammate doesn't restart the comparison on every key. */
function useCurrentText(doc: Y.Doc, kind: FileKind): string {
  const [text, setText] = useState(() => takeSnapshot(doc, kind).plain_text);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setText(takeSnapshot(doc, kind).plain_text), LIVE_DELAY_MS);
    };
    doc.on("update", changed);
    return () => {
      clearTimeout(timer);
      doc.off("update", changed);
    };
  }, [doc, kind]);
  return text;
}
