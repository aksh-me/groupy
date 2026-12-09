import Link from "next/link";
import { Header } from "@/components/Header";
import { getWorkspaceContext, ROLE_LABEL } from "@/lib/workspace";

export default async function WorkspaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);

  return (
    <>
      <Header />
      {ctx ? (
        <div className="mx-auto flex max-w-5xl flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold">{ctx.workspace.name}</h1>
            <span data-testid="role-badge" className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs dark:border-neutral-700">
              {ROLE_LABEL[ctx.role]}
            </span>
          </div>
          <nav className="flex gap-4 border-b border-neutral-200 pb-2 text-sm dark:border-neutral-800">
            <Link href={`/w/${workspaceId}`} className="hover:underline">Files</Link>
            <Link href={`/w/${workspaceId}/members`} className="hover:underline">Members</Link>
          </nav>
          {children}
        </div>
      ) : (
        <main className="mx-auto max-w-3xl p-6">
          <p>This workspace doesn&apos;t exist, or you&apos;re not a member.</p>
          <Link href="/workspaces" className="underline">Back to your workspaces</Link>
        </main>
      )}
    </>
  );
}
