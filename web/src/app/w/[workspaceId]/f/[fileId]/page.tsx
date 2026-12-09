import { notFound } from "next/navigation";
import { LANGUAGE_LABEL, type Language } from "@groupy/shared";
import { createClient } from "@/lib/supabase/server";

export default async function FilePage({ params }: { params: Promise<{ workspaceId: string; fileId: string }> }) {
  const { workspaceId, fileId } = await params;
  const supabase = await createClient();
  const { data: file } = await supabase
    .from("files")
    .select("name, kind, language")
    .eq("id", fileId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!file) notFound();

  return (
    <main className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{file.name}</h2>
      <p className="text-sm text-neutral-500">{file.kind === "doc" ? "Document" : LANGUAGE_LABEL[(file.language ?? "plain") as Language]}</p>
      {/* The live editor arrives in Task 8. */}
    </main>
  );
}
