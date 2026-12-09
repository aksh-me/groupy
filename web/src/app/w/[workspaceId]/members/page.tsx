import { headers } from "next/headers";
import { can, type Role } from "@groupy/shared";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext, ROLE_LABEL } from "@/lib/workspace";
import { changeRole, createInvite, leaveWorkspace, removeMember, revokeInvite } from "../actions";
import { CopyButton } from "./copy-button";
import { DeleteWorkspace } from "./delete-workspace";

export default async function MembersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) return null; // the layout already explains
  const manage = can(ctx.role, "manageMembers");
  const supabase = await createClient();

  const { data: rows } = await supabase.from("memberships").select("user_id, role").eq("workspace_id", workspaceId);
  const ids = (rows ?? []).map((r) => r.user_id);
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", ids);
  const nameOf = new Map((profiles ?? []).map((p) => [p.id, p.display_name as string]));
  const members = (rows ?? [])
    .map((r) => ({ id: r.user_id as string, role: r.role as Role, name: nameOf.get(r.user_id) ?? "Someone" }))
    .sort((a, b) => (a.role === "owner" ? -1 : b.role === "owner" ? 1 : a.name.localeCompare(b.name)));

  let invites: { token: string; role: Role; expires_at: string }[] = [];
  let origin = "";
  if (manage) {
    const { data } = await supabase
      .from("invites")
      .select("token, role, expires_at")
      .eq("workspace_id", workspaceId)
      .is("revoked_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    invites = (data ?? []) as typeof invites;
    const h = await headers();
    origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  }

  const small = "rounded border px-2 py-0.5 text-sm";
  return (
    <main className="flex flex-col gap-8">
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Members</h2>
        <ul className="divide-y divide-neutral-200 rounded border border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              <span>{m.name}{m.id === ctx.userId && " (you)"}</span>
              {manage && m.role !== "owner" ? (
                <div className="flex items-center gap-2">
                  <form action={changeRole.bind(null, workspaceId, m.id)} className="flex items-center gap-1">
                    <select name="role" defaultValue={m.role} aria-label={`Role for ${m.name}`} className={small}>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button aria-label={`Save role for ${m.name}`} className={small}>Save</button>
                  </form>
                  <form action={removeMember.bind(null, workspaceId, m.id)}>
                    <button aria-label={`Remove ${m.name}`} className={`${small} text-red-600`}>Remove</button>
                  </form>
                </div>
              ) : (
                <span className="text-sm text-neutral-500">{ROLE_LABEL[m.role]}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {manage && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Invite links</h2>
          <p className="text-sm text-neutral-500">Anyone with a link can join with its role until it expires (7 days) or you revoke it. Share it in your group chat.</p>
          <form action={createInvite.bind(null, workspaceId)} className="flex items-center gap-2">
            <select name="role" defaultValue="editor" aria-label="Role for new invite" className={small}>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
            <button className={small}>Create invite link</button>
          </form>
          <ul className="flex flex-col gap-2">
            {invites.map((i) => (
              <li key={i.token} className="flex flex-wrap items-center gap-2 text-sm">
                <code data-testid="invite-link" className="rounded bg-neutral-100 px-2 py-0.5 dark:bg-neutral-900">{`${origin}/invite/${i.token}`}</code>
                <span>{ROLE_LABEL[i.role]} · expires {new Date(i.expires_at).toLocaleDateString("en-CA")}</span>
                <CopyButton text={`${origin}/invite/${i.token}`} />
                <form action={revokeInvite.bind(null, workspaceId, i.token)}>
                  <button className={`${small} text-red-600`}>Revoke</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {manage ? (
        <DeleteWorkspace workspaceId={workspaceId} name={ctx.workspace.name} />
      ) : (
        <form action={leaveWorkspace.bind(null, workspaceId)}>
          <button className={`${small} text-red-600`}>Leave workspace</button>
        </form>
      )}
    </main>
  );
}
