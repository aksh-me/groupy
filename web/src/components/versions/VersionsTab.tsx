"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { VersionRow } from "@groupy/shared";
import { useSend } from "@/components/comments/ThreadCard";
import { btn, errorText, input } from "@/components/ui";
import { authorColor } from "@/lib/collab/colors";
import { ago } from "@/lib/time";
import type { VersionsApi } from "./useVersions";

type Props = {
  api: VersionsApi;
  viewer: { meId: string; memberIds: string[] };
  canEdit: boolean;
  /** The file has loaded at least once, so there is something real to save. */
  ready: boolean;
  /** Ids of the versions on screen in the comparison; "current" stands for the current text. */
  comparing: string[];
  onCompare: (id: string) => void;
  /** Restoring needs the live file, so it waits for the connection. */
  connected: boolean;
  onRestored: () => void;
};

/** Save a named version, then the list: the current text first, then saved versions, newest first. */
export function VersionsTab({ api, viewer, canEdit, ready, comparing, onCompare, connected, onRestored }: Props) {
  const { list, loading, error } = api;
  const [restored, setRestored] = useState<string | null>(null);
  async function restore(version: VersionRow) {
    setRestored(null);
    if (!(await api.restore(version))) return;
    setRestored(version.name);
    onRestored();
  }
  return (
    <div className="flex flex-col gap-2.5 p-3">
      {/* Stays in view when the list is scrolled: the answer to a button far down the list appears here. */}
      <div className="sticky top-0 z-10 -mx-3 -mt-3 bg-white px-3 text-[13px] *:py-2">
        {error && (
          <p role="alert" className={errorText}>
            {error}
          </p>
        )}
        <p role="status" className={restored && !error ? "font-medium text-text-2" : "sr-only"}>
          {restored && `Restored “${restored}”.`}
        </p>
      </div>
      {canEdit && <SaveForm api={api} ready={ready} />}
      <ul className="flex flex-col gap-2">
        <li className={card(comparing.includes("current"))}>
          <p className="text-[13px] font-bold text-text">Current text</p>
          <Meta comparing={comparing.includes("current")}>live</Meta>
        </li>
        {list.map((version) => (
          <Row
            key={version.id}
            version={version}
            viewer={viewer}
            canEdit={canEdit}
            comparing={comparing.includes(version.id)}
            onCompare={() => onCompare(version.id)}
            connected={connected}
            onRestore={() => restore(version)}
          />
        ))}
      </ul>
      {loading ? (
        <p className="px-1 py-2 text-[13px] text-text-3">Loading versions…</p>
      ) : (
        list.length === 0 &&
        !error && <p className="px-1 py-2 text-[13px] text-text-2">No saved versions yet.{canEdit && " Save one before a big change."}</p>
      )}
    </div>
  );
}

function SaveForm({ api, ready }: { api: VersionsApi; ready: boolean }) {
  const [name, setName] = useState("");
  const [busy, send] = useSend();
  return (
    <form
      className="flex gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || !name.trim()) return;
        void send(async () => {
          if (await api.save(name)) setName("");
        });
      }}
    >
      <input
        aria-label="Name this version"
        placeholder="Name this version"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className={`${input} min-w-0 flex-1`}
      />
      <button type="submit" className={btn.primary} disabled={busy || !ready || !name.trim()}>
        Save version
      </button>
    </form>
  );
}

function Row({ version, viewer, canEdit, comparing, onCompare, connected, onRestore }: {
  version: VersionRow;
  viewer: Props["viewer"];
  canEdit: boolean;
  comparing: boolean;
  onCompare: () => void;
  connected: boolean;
  onRestore: () => Promise<void>;
}) {
  const nameId = useId();
  const [confirming, setConfirming] = useState(false);
  const [busy, send] = useSend();
  const restoreButton = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  // The question's buttons disappear with it. Unless the person moved on, the keyboard goes back to where it was.
  useEffect(() => {
    if (asked.current && !confirming && document.activeElement === document.body) restoreButton.current?.focus();
    asked.current = confirming;
  }, [confirming]);
  return (
    <li className={card(comparing)}>
      <p id={nameId} className="text-[13px] font-bold wrap-break-word text-text">
        {version.name}
      </p>
      <Meta comparing={comparing}>
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ background: authorColor(version.created_by, viewer.meId, viewer.memberIds) }}
        />
        <span className="min-w-0 truncate">{version.created_by === viewer.meId ? "You" : version.author_name}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={version.created_at} className="tabular-nums">
          {ago(version.created_at)}
        </time>
        {version.is_automatic && <Tag>automatic</Tag>}
      </Meta>
      {confirming && canEdit ? (
        <div role="group" aria-labelledby={nameId} className="mt-2 flex flex-wrap items-center gap-1.5 rounded-md bg-ground p-2">
          <p id={`${nameId}-question`} className="basis-full text-[13px] font-medium text-text">
            Restore this version? The current text is saved first.
          </p>
          <button
            type="button"
            aria-describedby={`${nameId}-question`}
            className={btn.smallPrimary}
            disabled={busy || !connected}
            onClick={() =>
              void send(async () => {
                await onRestore();
                setConfirming(false);
              })
            }
          >
            Restore
          </button>
          <button type="button" autoFocus aria-describedby={`${nameId}-question`} className={btn.smallSecondary} disabled={busy} onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="mt-2 flex gap-1.5">
          <button type="button" aria-describedby={nameId} className={btn.smallSecondary} onClick={onCompare}>
            Compare
          </button>
          {canEdit && (
            <button ref={restoreButton} type="button" aria-describedby={nameId} className={btn.smallSecondary} disabled={!connected} onClick={() => setConfirming(true)}>
              Restore
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/** A version on screen in the comparison is ringed like an active comment thread. */
const card = (comparing: boolean) => `rounded-lg border bg-white p-2.5 ${comparing ? "border-line-strong ring-1 ring-line-strong" : "border-line"}`;

function Meta({ comparing, children }: { comparing: boolean; children: React.ReactNode }) {
  return (
    <div className="mt-0.5 flex items-center gap-1 text-xs text-text-3">
      {children}
      {comparing && <Tag>comparing</Tag>}
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="ml-1 rounded-full bg-ground px-1.5 text-[11px] leading-[18px] font-semibold text-text-2">{children}</span>;
}
