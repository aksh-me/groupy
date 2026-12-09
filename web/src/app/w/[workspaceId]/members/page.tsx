import { headers } from "next/headers";
import { can, type Role } from "@groupy/shared";
import { TopBar } from "@/components/TopBar";
import { btn, panel, select } from "@/components/ui";
import { initials, userColor, YOU_COLOR } from "@/lib/collab/colors";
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

  const { data: rows } = await supabase
    .from("memberships")
    .select("user_id, role")
    .eq("workspace_id", workspaceId)
    .order("created_at")
    .order("user_id");
  const ids = (rows ?? []).map((r) => r.user_id as string);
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

  return (
    <>
      <TopBar title="Members" parent={{ name: ctx.workspace.name, href: `/w/${workspaceId}` }} role={ctx.role} />
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-12 px-4 py-8 sm:px-8 sm:py-10">
        <section className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-bold tracking-[-0.01em]">People</h2>
            <span className="text-[13px] font-medium text-text-3 tabular-nums">
              {members.length} {members.length === 1 ? "member" : "members"}
            </span>
          </div>
          <ul className={`${panel} divide-y divide-line`}>
            {members.map((m) => {
              const you = m.id === ctx.userId;
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                  <span
                    aria-hidden="true"
                    className={`grid size-9 shrink-0 place-items-center rounded-xl text-xs font-bold ${you ? "text-white" : "text-ink"}`}
                    style={{ background: you ? YOU_COLOR : userColor(m.id, ids).color }}
                  >
                    {initials(m.name)}
                  </span>
                  <span className="min-w-0 flex-1 basis-40 truncate font-semibold">
                    {m.name}
                    {you && " (you)"}
                  </span>
                  {manage && m.role !== "owner" ? (
                    <div className="flex items-center gap-1">
                      <form action={changeRole.bind(null, workspaceId, m.id)} className="flex items-center gap-1">
                        <select name="role" defaultValue={m.role} aria-label={`Role for ${m.name}`} className={`${select} h-8`}>
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                        <button aria-label={`Save role for ${m.name}`} className={btn.smallSecondary}>
                          Save
                        </button>
                      </form>
                      <form action={removeMember.bind(null, workspaceId, m.id)}>
                        <button aria-label={`Remove ${m.name}`} className={btn.smallDanger}>
                          Remove
                        </button>
                      </form>
                    </div>
                  ) : (
                    <span className="text-[13px] font-medium text-text-3">{ROLE_LABEL[m.role]}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {manage && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2 className="text-xl font-bold tracking-[-0.01em]">Invite links</h2>
              <p className="max-w-[65ch] text-text-2">
                Anyone with a link can join with its role until it expires (7 days) or you revoke it. Share it in your group chat.
              </p>
            </div>
            <form action={createInvite.bind(null, workspaceId)} className="flex flex-wrap items-center gap-2">
              <select name="role" defaultValue="editor" aria-label="Role for new invite" className={select}>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button className={btn.primary}>Create invite link</button>
            </form>
            {invites.length > 0 && (
              <ul className={`${panel} divide-y divide-line`}>
                {invites.map((i) => (
                  <li key={i.token} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
                    <code
                      data-testid="invite-link"
                      className="min-w-0 flex-1 basis-64 truncate rounded-md bg-ground px-2 py-1 font-mono text-[13px] text-text-2"
                    >
                      {`${origin}/invite/${i.token}`}
                    </code>
                    <span className="text-[13px] text-text-3 tabular-nums">
                      {ROLE_LABEL[i.role]} · expires {new Date(i.expires_at).toLocaleDateString("en-CA")}
                    </span>
                    <div className="flex items-center gap-1">
                      <CopyButton text={`${origin}/invite/${i.token}`} />
                      <form action={revokeInvite.bind(null, workspaceId, i.token)}>
                        <button className={btn.smallDanger}>Revoke</button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="flex flex-col gap-3 border-t border-line pt-8">
          {manage ? (
            <DeleteWorkspace workspaceId={workspaceId} name={ctx.workspace.name} />
          ) : (
            <>
              <p className="text-text-2">Leaving removes your access. You&apos;ll need a new invite link to come back.</p>
              <form action={leaveWorkspace.bind(null, workspaceId)}>
                <button className={btn.danger}>Leave workspace</button>
              </form>
            </>
          )}
        </section>
      </main>
    </>
  );
}
