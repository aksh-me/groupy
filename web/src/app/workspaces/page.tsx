import Link from "next/link";
import type { Role } from "@groupy/shared";
import { Header } from "@/components/Header";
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
      <main className="mx-auto flex max-w-3xl flex-col gap-6 p-6">
        <h1 className="text-2xl font-semibold">Your workspaces</h1>
        <CreateWorkspaceForm />
        {workspaces.length === 0 ? (
          <p className="text-neutral-500">No workspaces yet. Create one, or open an invite link from a teammate.</p>
        ) : (
          <ul className="divide-y divide-neutral-200 rounded border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
            {workspaces.map((w) => (
              <li key={w.id} className="flex items-center justify-between px-4 py-3">
                <Link href={`/w/${w.id}`} className="font-medium hover:underline">{w.name}</Link>
                <span className="text-sm text-neutral-500">{ROLE_LABEL[w.role]}</span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
