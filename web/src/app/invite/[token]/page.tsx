import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { btn, panel } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Join a workspace · Groupy" };

// Opening an invite link while signed in joins the workspace straight away.
// (Signed-out visitors are sent to sign-in first by the proxy, then come back here.)
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invite", { p_token: token });
  if (!error && data) redirect(`/w/${data}`);

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className={`${panel} flex flex-col gap-3 p-6`}>
          <h1 className="text-xl font-bold">Couldn&apos;t join</h1>
          <p className="text-text-2">
            {error?.message ?? "Something went wrong."} Ask the workspace owner for a new link.
          </p>
          <Link href="/workspaces" className={`${btn.secondary} mt-2 self-start`}>
            Back to your workspaces
          </Link>
        </div>
      </main>
    </>
  );
}
