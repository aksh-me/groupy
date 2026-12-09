"use server";

import { redirect } from "next/navigation";
import { validateName } from "@groupy/shared";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string | null };

export async function createWorkspace(_: FormState, form: FormData): Promise<FormState> {
  let name: string;
  try {
    name = validateName(String(form.get("name") ?? ""));
  } catch (e) {
    return { error: (e as Error).message };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.from("workspaces").insert({ name }).select("id").single();
  if (error) return { error: "Couldn't create the workspace. Please try again." };
  redirect(`/w/${data.id}`);
}
