"use client";

import { useEffect, useState } from "react";
import type { HocuspocusProvider } from "@hocuspocus/provider";
import type { CollabUser } from "@/lib/collab/useCollab";

/** Everyone who has this file open right now, from the sync server's awareness (presence) messages. */
export function Presence({ provider }: { provider: HocuspocusProvider }) {
  const [people, setPeople] = useState<Array<CollabUser & { id: number }>>([]);

  useEffect(() => {
    const awareness = provider.awareness;
    if (!awareness) return;
    const update = () =>
      setPeople(
        [...awareness.getStates()]
          .filter(([, state]) => state.user)
          .map(([id, state]) => ({ id, ...(state.user as CollabUser) })),
      );
    update();
    awareness.on("change", update);
    return () => awareness.off("change", update);
  }, [provider]);

  return (
    <ul data-testid="presence" aria-label="People in this file" className="flex flex-wrap gap-2">
      {people.map((p) => (
        <li key={p.id} className="flex items-center gap-1 text-sm">
          <span aria-hidden className="inline-block size-3 rounded-full" style={{ background: p.color }} />
          {p.name}
        </li>
      ))}
    </ul>
  );
}
