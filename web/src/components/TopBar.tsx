import Link from "next/link";
import type { Role } from "@groupy/shared";
import { ROLE_LABEL } from "@/lib/roles";

type Props = {
  title: string;
  parent?: { name: string; href: string };
  role: Role;
  inviteHref?: string;
  children?: React.ReactNode;
};

/** The ink bar across the top of every workspace page: where you are, live status, your role, invite. */
export function TopBar({ title, parent, role, inviteHref, children }: Props) {
  return (
    <header className="on-ink flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 bg-ink px-4 py-2 text-on-ink sm:px-6">
      <div className="flex min-w-0 flex-1 basis-48 items-center gap-2 text-sm">
        {parent && (
          <>
            <Link href={parent.href} className="hidden max-w-[16rem] truncate rounded text-on-ink-2 hover:text-on-ink sm:inline">
              {parent.name}
            </Link>
            <span aria-hidden="true" className="hidden text-ink-3 sm:inline">
              /
            </span>
          </>
        )}
        <h1 className="truncate text-[15px] font-semibold text-white">{title}</h1>
      </div>
      {children}
      <span
        data-testid="role-badge"
        className="inline-flex h-6 shrink-0 items-center rounded-xl border border-you/70 px-3 text-xs font-semibold text-you-on-ink"
      >
        {ROLE_LABEL[role]}
      </span>
      {inviteHref && (
        <Link href={inviteHref} className="inline-flex h-9 items-center rounded-md bg-you px-4 text-sm font-semibold text-white hover:bg-you-hover">
          Invite
        </Link>
      )}
    </header>
  );
}
