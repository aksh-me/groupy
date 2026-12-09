import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}

export async function Header() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", data.user.id).single();

  return (
    <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-3 dark:border-neutral-800">
      <Link href="/workspaces" className="text-lg font-semibold">Groupy</Link>
      <div className="flex items-center gap-4 text-sm">
        <span>{profile?.display_name ?? data.user.email}</span>
        <form action={signOut}>
          <button className="rounded border border-neutral-300 px-3 py-1 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900">Sign out</button>
        </form>
      </div>
    </header>
  );
}
