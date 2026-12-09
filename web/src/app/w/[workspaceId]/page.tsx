import Link from "next/link";
import { can, LANGUAGE_LABEL, type Language } from "@groupy/shared";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/workspace";
import { DeleteFile, NewFileForm, RenameFile } from "./file-controls";

type FileRow = { id: string; kind: "doc" | "code"; name: string; language: Language | null; updated_at: string };

export default async function FilesPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) return null; // the layout already explains
  const manage = can(ctx.role, "manageFiles");

  const supabase = await createClient();
  const { data } = await supabase
    .from("files")
    .select("id, kind, name, language, updated_at")
    .eq("workspace_id", workspaceId)
    .order("name");
  const files = (data ?? []) as FileRow[];

  return (
    <main className="flex flex-col gap-4">
      {manage && <NewFileForm workspaceId={workspaceId} />}
      {files.length === 0 ? (
        <p className="text-neutral-500">No files yet.</p>
      ) : (
        <ul className="divide-y divide-neutral-200 rounded border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              <div className="flex items-center gap-3">
                <span aria-hidden>{f.kind === "doc" ? "📄" : "⌨️"}</span>
                <Link href={`/w/${workspaceId}/f/${f.id}`} className="font-medium hover:underline">{f.name}</Link>
                <span className="text-sm text-neutral-500">
                  {f.kind === "doc" ? "Document" : LANGUAGE_LABEL[f.language ?? "plain"]} · updated {new Date(f.updated_at).toLocaleDateString("en-CA")}
                </span>
              </div>
              {manage && (
                <div className="flex items-center gap-2">
                  <RenameFile workspaceId={workspaceId} fileId={f.id} kind={f.kind} name={f.name} />
                  <DeleteFile workspaceId={workspaceId} fileId={f.id} name={f.name} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
