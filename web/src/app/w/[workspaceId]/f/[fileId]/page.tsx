import { notFound } from "next/navigation";
import { can, type Language } from "@groupy/shared";
import { LiveFile } from "@/components/editors/LiveFile";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";

export default async function FilePage({ params }: { params: Promise<{ workspaceId: string; fileId: string }> }) {
  const { workspaceId, fileId } = await params;
  const context = await getWorkspaceContext(workspaceId);
  if (!context) notFound();
  const supabase = await createClient();
  const [{ data: file }, { data: profile }, { data: members }] = await Promise.all([
    supabase.from("files").select("name, kind, language").eq("id", fileId).eq("workspace_id", workspaceId).maybeSingle(),
    supabase.from("profiles").select("display_name").eq("id", context.userId).single(),
    // Join order decides chat colours, the same on every teammate's screen.
    supabase.from("memberships").select("user_id").eq("workspace_id", workspaceId).order("created_at").order("user_id"),
  ]);
  if (!file) notFound();

  return (
    <LiveFile
      fileId={fileId}
      workspace={context.workspace}
      name={file.name}
      kind={file.kind}
      language={(file.language ?? "plain") as Language}
      role={context.role}
      canEdit={can(context.role, "edit")}
      canInvite={can(context.role, "manageMembers")}
      me={{ id: context.userId, name: profile?.display_name ?? "Someone" }}
      memberIds={(members ?? []).map((m) => m.user_id as string)}
    />
  );
}
