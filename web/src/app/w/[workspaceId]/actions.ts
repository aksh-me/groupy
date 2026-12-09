"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Every action here is also checked by the database's rules; a request the rules refuse changes nothing.

function invitableRole(value: FormDataEntryValue | null): "editor" | "viewer" {
  if (value === "editor" || value === "viewer") return value;
  throw new Error("Unknown role");
}

async function run(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function createInvite(workspaceId: string, form: FormData) {
  const supabase = await createClient();
  await run(supabase.from("invites").insert({ workspace_id: workspaceId, role: invitableRole(form.get("role")) }));
  revalidatePath(`/w/${workspaceId}/members`);
}

export async function revokeInvite(workspaceId: string, token: string) {
  const supabase = await createClient();
  await run(supabase.from("invites").update({ revoked_at: new Date().toISOString() }).eq("token", token));
  revalidatePath(`/w/${workspaceId}/members`);
}

export async function changeRole(workspaceId: string, userId: string, form: FormData) {
  const supabase = await createClient();
  await run(supabase.from("memberships").update({ role: invitableRole(form.get("role")) }).eq("workspace_id", workspaceId).eq("user_id", userId));
  revalidatePath(`/w/${workspaceId}`, "layout");
}

export async function removeMember(workspaceId: string, userId: string) {
  const supabase = await createClient();
  await run(supabase.from("memberships").delete().eq("workspace_id", workspaceId).eq("user_id", userId));
  revalidatePath(`/w/${workspaceId}/members`);
}

export async function leaveWorkspace(workspaceId: string) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  await run(supabase.from("memberships").delete().eq("workspace_id", workspaceId).eq("user_id", data.user!.id));
  redirect("/workspaces");
}

export async function deleteWorkspace(workspaceId: string) {
  const supabase = await createClient();
  await run(supabase.from("workspaces").delete().eq("id", workspaceId));
  redirect("/workspaces");
}
