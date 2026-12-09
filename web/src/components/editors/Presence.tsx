"use client";

import { useEffect, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import { initials, YOU_COLOR } from "@/lib/collab/colors";
import type { CollabUser } from "@/lib/collab/useCollab";

export type Person = CollabUser & { id: number; you: boolean };

/** Everyone who has this file open right now, from the sync server's awareness (presence) messages. */
export function usePeople(provider: HocuspocusProvider | undefined): Person[] {
  const [people, setPeople] = useState<Person[]>([]);

  useEffect(() => {
    const awareness = provider?.awareness;
    if (!awareness) return;
    let last = "";
    const update = () => {
      const next = [...awareness.getStates()]
        .filter(([, state]) => state.user)
        .map(([id, state]) => ({ id, you: id === awareness.clientID, ...(state.user as CollabUser) }))
        // Teammates first, you last, like a chat's member strip.
        .sort((a, b) => Number(a.you) - Number(b.you));
      // Cursor moves also fire "change"; re-rendering the editor on each one can drop keystrokes.
      const key = JSON.stringify(next.map((p) => [p.id, p.name, p.color]));
      if (key === last) return;
      last = key;
      setPeople(next);
    };
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [provider]);

  return people;
}

const SHOWN = 4;

export function Presence({ people }: { people: Person[] }) {
  const extra = people.length - SHOWN;
  return (
    <ul data-testid="presence" aria-label="People in this file" className="flex items-center pl-1">
      {people.slice(0, SHOWN).map((p) => (
        <li
          key={p.id}
          title={p.you ? `${p.name} (you)` : p.name}
          className={`-ml-1 grid size-8 place-items-center rounded-xl border-2 border-ink text-xs font-bold ${p.you ? "text-white" : "text-ink"}`}
          style={{ background: p.you ? YOU_COLOR : p.color }}
        >
          <span aria-hidden="true">{initials(p.name)}</span>
          <span className="sr-only">
            {p.name}
            {p.you && " (you)"}
          </span>
        </li>
      ))}
      {extra > 0 && (
        <li
          title={people.slice(SHOWN).map((p) => p.name).join(", ")}
          className="-ml-1 grid size-8 place-items-center rounded-xl border-2 border-ink bg-ink-3 text-xs font-bold text-on-ink tabular-nums"
        >
          <span aria-hidden="true">+{extra}</span>
          <span className="sr-only">{people.slice(SHOWN).map((p) => p.name).join(", ")}</span>
        </li>
      )}
    </ul>
  );
}
