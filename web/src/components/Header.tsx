import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/auth-actions";
import { Logo } from "./Logo";

/** Top bar for pages outside a workspace (workspace list, invite errors). */
export async function Header() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", data.user.id).single();

  return (
    <header className="on-ink flex h-14 shrink-0 items-center justify-between bg-ink px-4 text-on-ink sm:px-6">
      <Link href="/workspaces" aria-label="Groupy, your workspaces" className="rounded-md">
        <Logo />
      </Link>
      <div className="flex items-center gap-3 text-sm">
        <span className="hidden max-w-60 truncate text-on-ink-2 sm:inline">{profile?.display_name ?? data.user.email}</span>
        <form action={signOut}>
          <button className="h-8 rounded-md border border-ink-3 bg-ink-2 px-3 text-[13px] font-semibold text-on-ink hover:border-you-on-ink/60">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
