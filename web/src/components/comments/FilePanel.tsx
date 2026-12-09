"use client";

export type PanelTab = "comments" | "versions";

type Props = {
  tab: PanelTab;
  onTab: (tab: PanelTab) => void;
  openCount: number;
  onClose: () => void;
  children: React.ReactNode; // the Comments tab
};

export const PANEL_ID = "file-panel";

/**
 * The right-hand panel: a 320px column from `lg` up, a full-height sheet over the page below it.
 * The column stretches with the page; its inside sticks to the top of the screen while the file scrolls.
 */
export function FilePanel({ tab, onTab, openCount, onClose, children }: Props) {
  const tabs: { id: PanelTab; label: string; count?: number }[] = [
    { id: "comments", label: "Comments", count: openCount },
    { id: "versions", label: "Versions" },
  ];
  return (
    <aside
      id={PANEL_ID}
      aria-label="Comments and versions"
      className="fixed inset-y-0 right-0 z-40 w-[min(100%,22rem)] border-l border-line bg-white shadow-[0_12px_32px_-12px_rgb(29_26_51/0.45)] lg:static lg:z-auto lg:w-80 lg:shrink-0 lg:shadow-none"
    >
      <div className="flex h-full flex-col lg:sticky lg:top-0 lg:h-auto lg:max-h-dvh">
        <div role="tablist" aria-label="Panel" className="flex shrink-0 items-end gap-1 border-b border-line px-3 pt-2.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`panel-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => onTab(t.id)}
              className="-mb-px flex h-10 items-center gap-1.5 border-b-2 border-transparent px-2.5 text-[13px] font-semibold text-text-3 hover:text-text aria-selected:border-you aria-selected:text-text"
            >
              {t.label}
              {t.count !== undefined && t.count > 0 && (
                <span className="rounded-full bg-ground px-1.5 text-[11px] leading-[18px] font-semibold text-text-2 tabular-nums">{t.count}</span>
              )}
            </button>
          ))}
          <button
            type="button"
            aria-label="Close panel"
            onClick={onClose}
            className="mb-1 ml-auto grid size-8 place-items-center rounded-md text-text-3 hover:bg-ground hover:text-text lg:hidden"
          >
            <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
              <path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`panel-tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto">
          {tab === "comments" ? children : <p className="p-4 text-[13px] text-text-2">Saved versions arrive in the next update.</p>}
        </div>
      </div>
    </aside>
  );
}
