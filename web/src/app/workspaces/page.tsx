import Link from "next/link";
import type { Role } from "@groupy/shared";
import { Header } from "@/components/Header";
import { panel } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABEL } from "@/lib/workspace";
import { CreateWorkspaceForm } from "./create-form";

export const metadata = { title: "Your workspaces · Groupy" };

export default async function WorkspacesPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data } = await supabase
    .from("memberships")
    .select("role, workspaces(id, name)")
    .eq("user_id", auth.user!.id);
  const workspaces = (data ?? [])
    .map((m) => ({ role: m.role as Role, ...(m.workspaces as unknown as { id: string; name: string }) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-2">
          <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.02em]">Your workspaces</h1>
          <p className="text-text-2">One workspace per group project. Everyone in it can open its files.</p>
        </div>

        <CreateWorkspaceForm />

        {workspaces.length === 0 ? (
          <div className={`${panel} flex flex-col gap-1 px-6 py-8`}>
            <p className="font-semibold">No workspaces yet</p>
            <p className="text-text-2">Create one above, or open an invite link a teammate shared in your group chat.</p>
          </div>
        ) : (
          <ul className={`${panel} divide-y divide-line`}>
            {workspaces.map((w) => (
              <li key={w.id} className="relative flex items-center gap-4 px-5 py-4 first:rounded-t-lg last:rounded-b-lg hover:bg-[#faf9fd]">
                <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink text-sm font-bold text-on-ink">
                  {[...w.name.trim()][0]?.toUpperCase()}
                </span>
                <Link href={`/w/${w.id}`} className="min-w-0 flex-1 truncate font-semibold after:absolute after:inset-0 hover:text-you">
                  {w.name}
                </Link>
                <span className="text-[13px] font-medium text-text-3 tabular-nums">{ROLE_LABEL[w.role]}</span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
