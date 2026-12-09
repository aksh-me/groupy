import Link from "next/link";
import { Header } from "@/components/Header";
import { LogoMark } from "@/components/Logo";
import { btn, panel } from "@/components/ui";
import { signOut } from "@/lib/auth-actions";
import { initials } from "@/lib/collab/colors";
import { ago } from "@/lib/time";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { RailNav, type RailFile } from "./rail-nav";

function railFiles(rows: { id: string; name: string; kind: "doc" | "code"; updated_at: string }[]): RailFile[] {
  const now = Date.now();
  return rows.map((f) => ({ id: f.id, name: f.name, kind: f.kind, ago: ago(f.updated_at, now) }));
}

export default async function WorkspaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);

  if (!ctx) {
    return (
      <>
        <Header />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
          <div className={`${panel} flex flex-col gap-3 p-6`}>
            <p className="font-semibold">This workspace doesn&apos;t exist, or you&apos;re not a member.</p>
            <p className="text-text-2">If a teammate invited you, open their invite link again.</p>
            <Link href="/workspaces" className={`${btn.secondary} mt-2 self-start`}>
              Back to your workspaces
            </Link>
          </div>
        </main>
      </>
    );
  }

  const supabase = await createClient();
  const [{ data: fileRows }, { data: profile }] = await Promise.all([
    supabase.from("files").select("id, kind, name, updated_at").eq("workspace_id", workspaceId).order("updated_at", { ascending: false }).limit(30),
    supabase.from("profiles").select("display_name").eq("id", ctx.userId).single(),
  ]);
  const files = railFiles(fileRows ?? []);
  const me = (profile?.display_name as string | undefined) ?? "You";

  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
      <aside className="on-ink flex flex-wrap items-center gap-x-4 gap-y-2 bg-ink px-4 py-2 text-on-ink lg:sticky lg:top-0 lg:h-dvh lg:w-66 lg:shrink-0 lg:flex-col lg:flex-nowrap lg:items-stretch lg:gap-0 lg:px-4 lg:py-0 lg:pb-4">
        <Link href="/workspaces" aria-label="Groupy, your workspaces" className="flex h-10 items-center gap-2 rounded-md text-xl font-bold tracking-[-0.01em] lg:h-14">
          <LogoMark />
          <span className="hidden lg:inline">Groupy</span>
        </Link>
        <p className="hidden border-t border-ink-3 px-2 pt-4 pb-2 font-semibold text-white lg:block">{ctx.workspace.name}</p>

        <RailNav workspaceId={workspaceId} files={files} />

        <div className="ml-auto flex items-center gap-2 lg:mt-auto lg:ml-0 lg:border-t lg:border-ink-3 lg:pt-4">
          <span aria-hidden="true" className="hidden size-8 shrink-0 place-items-center rounded-xl bg-you text-xs font-bold text-white lg:grid">
            {initials(me)}
          </span>
          <span className="hidden min-w-0 flex-1 truncate text-sm font-medium lg:block">{me}</span>
          <form action={signOut}>
            <button className="h-8 rounded-md px-2 text-[13px] font-semibold text-on-ink-2 hover:bg-ink-2 hover:text-on-ink">Sign out</button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
