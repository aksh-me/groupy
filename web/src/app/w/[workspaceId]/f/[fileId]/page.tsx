import { notFound } from "next/navigation";
import { can, LANGUAGE_LABEL, type Language } from "@groupy/shared";
import { LiveFile } from "@/components/editors/LiveFile";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";

export default async function FilePage({ params }: { params: Promise<{ workspaceId: string; fileId: string }> }) {
  const { workspaceId, fileId } = await params;
  const context = await getWorkspaceContext(workspaceId);
  if (!context) notFound();
  const supabase = await createClient();
  const [{ data: file }, { data: profile }] = await Promise.all([
    supabase.from("files").select("name, kind, language").eq("id", fileId).eq("workspace_id", workspaceId).maybeSingle(),
    supabase.from("profiles").select("display_name").eq("id", context.userId).single(),
  ]);
  if (!file) notFound();
  const language = (file.language ?? "plain") as Language;

  return (
    <main className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{file.name}</h2>
      <p className="text-sm text-neutral-500">{file.kind === "doc" ? "Document" : LANGUAGE_LABEL[language]}</p>
      <LiveFile
        fileId={fileId}
        workspaceId={workspaceId}
        name={file.name}
        kind={file.kind}
        language={language}
        canEdit={can(context.role, "edit")}
        me={{ id: context.userId, name: profile?.display_name ?? "Someone" }}
      />
    </main>
  );
}
