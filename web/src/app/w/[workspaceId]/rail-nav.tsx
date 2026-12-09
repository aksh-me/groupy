"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileIcon } from "@/components/FileIcon";

export type RailFile = { id: string; name: string; kind: "doc" | "code"; ago: string };

const navLink =
  "flex h-8 items-center gap-2 rounded-md px-2 text-sm font-medium text-on-ink-2 hover:bg-ink-2 hover:text-on-ink aria-[current=page]:bg-you aria-[current=page]:text-white";

/** Workspace navigation, plus (on every page but the file list itself) the files, for switching. */
export function RailNav({ workspaceId, files }: { workspaceId: string; files: RailFile[] }) {
  const path = usePathname();
  const base = `/w/${workspaceId}`;
  const onFiles = path === base;
  const onMembers = path === `${base}/members`;

  return (
    <>
      <nav aria-label="Workspace" className="flex gap-1 lg:mt-2 lg:flex-col">
        <Link href={base} aria-current={onFiles ? "page" : undefined} className={navLink}>
          <FileIcon kind="doc" />
          Files
        </Link>
        <Link href={`${base}/members`} aria-current={onMembers ? "page" : undefined} className={navLink}>
          <PeopleIcon />
          Members
        </Link>
      </nav>

      {!onFiles && files.length > 0 && (
        <section aria-label="Recently edited" className="mt-6 hidden min-h-0 flex-1 flex-col lg:flex">
          <h2 className="px-2 pb-2 text-xs font-semibold text-on-ink-2">Recently edited</h2>
          <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto [scrollbar-color:var(--color-ink-3)_transparent]">
            {files.map((f) => {
              const here = path === `${base}/f/${f.id}`;
              return (
                <li key={f.id}>
                  <Link
                    href={`${base}/f/${f.id}`}
                    aria-current={here ? "page" : undefined}
                    className="flex h-8 items-center gap-2 rounded-md px-2 text-sm font-medium text-[#cfcbea] hover:bg-ink-2 hover:text-white aria-[current=page]:bg-ink-3 aria-[current=page]:text-white"
                  >
                    <FileIcon kind={f.kind} />
                    <span className={`min-w-0 flex-1 truncate ${f.kind === "code" ? "font-mono text-[13px]" : ""}`}>{f.name}</span>
                    <span className="shrink-0 text-xs text-on-ink-2 tabular-nums">{f.ago}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

function PeopleIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden="true">
      <circle cx="6" cy="5.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M1.5 13c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11 3.5a2.5 2.5 0 0 1 0 4.5M13 10c1 .6 1.5 1.7 1.5 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
