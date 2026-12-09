import Link from "next/link";
import { can, LANGUAGE_LABEL, type Language } from "@groupy/shared";
import { FileIcon } from "@/components/FileIcon";
import { TopBar } from "@/components/TopBar";
import { panel } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { ago } from "@/lib/time";
import { getWorkspaceContext } from "@/lib/workspace";
import { DeleteFile, NewFileForm, RenameFile } from "./file-controls";

type FileRow = { id: string; kind: "doc" | "code"; name: string; language: Language | null; updated_at: string };

function withAgo(rows: FileRow[]) {
  const now = Date.now();
  return rows.map((f) => ({ ...f, ago: ago(f.updated_at, now) }));
}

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
  const files = withAgo((data ?? []) as FileRow[]);

  return (
    <>
      <TopBar
        title={ctx.workspace.name}
        role={ctx.role}
        inviteHref={can(ctx.role, "manageMembers") ? `/w/${workspaceId}/members` : undefined}
      />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-10">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-bold tracking-[-0.01em]">Files</h2>
          <span className="text-[13px] font-medium text-text-3 tabular-nums">
            {files.length} {files.length === 1 ? "file" : "files"}
          </span>
        </div>

        {manage && <NewFileForm workspaceId={workspaceId} />}

        {files.length === 0 ? (
          <div className={`${panel} flex flex-col gap-1 px-6 py-8`}>
            <p className="font-semibold">No files yet</p>
            <p className="text-text-2">
              {manage
                ? "Name a file above, then choose document or code. A name ending in .py or .ts gets that language's highlighting."
                : "Files your group creates will show up here."}
            </p>
          </div>
        ) : (
          <ul className={`${panel} divide-y divide-line`}>
            {files.map((f) => (
              <li key={f.id} className="group flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 first:rounded-t-lg last:rounded-b-lg hover:bg-[#faf9fd] sm:px-5">
                <span
                  aria-hidden="true"
                  className={`grid size-8 shrink-0 place-items-center rounded-md ${f.kind === "doc" ? "bg-you-soft text-you" : "bg-ground text-text-2"}`}
                >
                  <FileIcon kind={f.kind} />
                </span>
                <div className="flex min-w-0 flex-1 basis-48 flex-col">
                  <Link
                    href={`/w/${workspaceId}/f/${f.id}`}
                    className={`truncate font-semibold hover:text-you ${f.kind === "code" ? "font-mono text-[15px]" : ""}`}
                  >
                    {f.name}
                  </Link>
                  <span className="text-[13px] text-text-3">{f.kind === "doc" ? "Document" : LANGUAGE_LABEL[f.language ?? "plain"]}</span>
                </div>
                {manage && (
                  <div className="flex items-center gap-1 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 sm:has-[form]:opacity-100">
                    <RenameFile workspaceId={workspaceId} fileId={f.id} kind={f.kind} name={f.name} />
                    <DeleteFile workspaceId={workspaceId} fileId={f.id} name={f.name} />
                  </div>
                )}
                <time dateTime={f.updated_at} title={`Updated ${new Date(f.updated_at).toLocaleString("en-CA")}`} className="w-10 shrink-0 text-right text-[13px] text-text-3 tabular-nums">
                  {f.ago}
                </time>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
