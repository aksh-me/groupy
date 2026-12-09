"use client";

import { useEffect, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import type { CollabStatus } from "@/lib/collab/useCollab";

/** One check while a change is on its way, two once the sync server has it (and so has everyone here). */
export function DeliveredChecks({ delivered }: { delivered: boolean }) {
  return (
    <svg viewBox="0 0 18 11" className="h-[11px] w-[18px] shrink-0" aria-hidden="true">
      <path
        d="M1 6l3.2 3.2L10 1.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={delivered ? "text-delivered" : "text-on-ink-2"}
      />
      {delivered && (
        <path
          d="M7.6 8.6l.6.6L14 1.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="receipt-second text-delivered"
        />
      )}
    </svg>
  );
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

function here(others: { name: string }[]): string {
  if (others.length === 0) return "only you here";
  const names = others.map((p) => firstName(p.name));
  if (names.length === 1) return `${names[0]} is here`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are here`;
  return `${names[0]}, ${names[1]} +${names.length - 2} are here`;
}

type ReceiptProps = { provider: HocuspocusProvider; status: CollabStatus; others: { name: string; color: string }[]; readOnly: boolean };

/**
 * The delivery receipt: the file page's live status, drawn in group-chat grammar.
 * Fixed width, so a change of state never moves anything around it.
 */
export function Receipt({ provider, status, others, readOnly }: ReceiptProps) {
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let slow: ReturnType<typeof setTimeout> | undefined;
    // A round trip takes a few dozen ms; only say "Sending…" when it's actually slow, so typing doesn't flicker.
    const update = () => {
      clearTimeout(slow);
      if (provider.hasUnsyncedChanges) slow = setTimeout(() => setPending(true), 600);
      else setPending(false);
    };
    update();
    provider.on("unsyncedChanges", update);
    provider.on("synced", update);
    return () => {
      clearTimeout(slow);
      provider.off("unsyncedChanges", update);
      provider.off("synced", update);
    };
  }, [provider]);

  const online = status === "connected";
  const delivered = online && !pending;
  // Viewers send nothing, so their receipt only says whether they're following live.
  const text = readOnly
    ? online
      ? `Live · ${here(others)}`
      : "Not connected"
    : !online
      ? "Not connected · kept on this device"
      : pending
        ? "Sending…"
        : `Delivered · ${here(others)}`;

  return (
    <p
      aria-live="polite"
      className="flex h-8 w-8 items-center justify-center gap-2 overflow-hidden rounded-xl bg-ink-2 text-xs font-medium text-on-ink sm:w-[18.5rem] sm:justify-start sm:px-3"
    >
      {readOnly ? (
        <span aria-hidden="true" className={`mx-1 size-2 shrink-0 rounded-full ${online ? "bg-delivered" : "bg-on-ink-2"}`} />
      ) : (
        <DeliveredChecks key={delivered ? "d" : "p"} delivered={delivered} />
      )}
      <span className="sr-only min-w-0 flex-1 truncate sm:not-sr-only sm:whitespace-nowrap">{text}</span>
      {online && others.length > 0 && (
        <span aria-hidden="true" className="hidden shrink-0 gap-1 sm:flex">
          {others.slice(0, 4).map((p, i) => (
            <span key={i} className="size-2 rounded-full" style={{ background: p.color }} />
          ))}
        </span>
      )}
    </p>
  );
}
