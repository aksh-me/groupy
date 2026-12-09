"use server";

import { revalidatePath } from "next/cache";
import { languageFromFilename, validateName } from "@groupy/shared";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string | null };

function nameFrom(form: FormData): string | FormState {
  try {
    return validateName(String(form.get("name") ?? ""));
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function createFile(workspaceId: string, _: FormState, form: FormData): Promise<FormState> {
  const name = nameFrom(form);
  if (typeof name !== "string") return name;
  const kind = form.get("kind") === "code" ? "code" : "doc";
  const supabase = await createClient();
  const { error } = await supabase
    .from("files")
    .insert({ workspace_id: workspaceId, kind, name, language: kind === "code" ? languageFromFilename(name) : null });
  if (error) return { error: "Couldn't create the file. Please try again." };
  revalidatePath(`/w/${workspaceId}`, "layout");
  return { error: null };
}

export async function renameFile(workspaceId: string, fileId: string, kind: "doc" | "code", _: FormState, form: FormData): Promise<FormState> {
  const name = nameFrom(form);
  if (typeof name !== "string") return name;
  const supabase = await createClient();
  // A code file's language follows its extension, so renaming main.py to app.ts switches to TypeScript.
  const changes = kind === "code" ? { name, language: languageFromFilename(name) } : { name };
  const { error } = await supabase.from("files").update(changes).eq("id", fileId);
  if (error) return { error: "Couldn't rename the file. Please try again." };
  revalidatePath(`/w/${workspaceId}`, "layout");
  return { error: null };
}

export async function deleteFile(workspaceId: string, fileId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("files").delete().eq("id", fileId);
  if (error) throw new Error(error.message);
  revalidatePath(`/w/${workspaceId}`, "layout");
}
