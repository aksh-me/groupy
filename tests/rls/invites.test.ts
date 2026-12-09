import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, joinerA: TestUser, joinerB: TestUser;
let ws: string;

beforeAll(async () => {
  [owner, editor, joinerA, joinerB] = await Promise.all(["owner", "editor", "joinerA", "joinerB"].map((l) => createTestUser(l)));
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }]);
});
afterAll(() => deleteTestUsers(owner, editor, joinerA, joinerB));

async function newInvite(role: "editor" | "viewer" = "viewer"): Promise<string> {
  const { data, error } = await owner.client.from("invites").insert({ workspace_id: ws, role }).select("token").single();
  if (error) throw error;
  return data.token as string;
}

const roleOf = async (user: TestUser) =>
  (await owner.client.from("memberships").select("role").eq("workspace_id", ws).eq("user_id", user.id).maybeSingle()).data?.role;

it("owner creates an invite with a long random token that expires in 7 days", async () => {
  const token = await newInvite();
  expect(token).toMatch(/^[0-9a-f]{48}$/);
  const { data } = await owner.client.from("invites").select("created_at, expires_at").eq("token", token).single();
  const days = (Date.parse(data!.expires_at) - Date.parse(data!.created_at)) / 86_400_000;
  expect(days).toBeCloseTo(7, 5);
});

it("an editor can't create invites or see existing ones", async () => {
  const { error } = await editor.client.from("invites").insert({ workspace_id: ws, role: "editor" });
  expect(error).not.toBeNull();
  await newInvite();
  const { data } = await editor.client.from("invites").select("token").eq("workspace_id", ws);
  expect(data).toEqual([]);
});

it("an invite can't grant the owner role", async () => {
  const { error } = await owner.client.from("invites").insert({ workspace_id: ws, role: "owner" });
  expect(error).not.toBeNull();
});

it("accepting joins with the invite's role, and several people can use one link", async () => {
  const token = await newInvite("viewer");
  for (const joiner of [joinerA, joinerB]) {
    const { data, error } = await joiner.client.rpc("accept_invite", { p_token: token });
    expect(error).toBeNull();
    expect(data).toBe(ws);
    expect(await roleOf(joiner)).toBe("viewer");
  }
});

it("re-accepting keeps the existing role", async () => {
  const token = await newInvite("viewer");
  const { error } = await editor.client.rpc("accept_invite", { p_token: token });
  expect(error).toBeNull();
  expect(await roleOf(editor)).toBe("editor");
});

it("unknown token is refused", async () => {
  const { error } = await joinerA.client.rpc("accept_invite", { p_token: "nope" });
  expect(error?.message).toContain("Invite not found");
});

it("expired invite is refused", async () => {
  const token = await newInvite();
  // An hour back, not a second: this machine's clock may differ from the database's.
  await adminClient().from("invites").update({ expires_at: new Date(Date.now() - 60 * 60 * 1000).toISOString() }).eq("token", token);
  await owner.client.from("memberships").delete().eq("workspace_id", ws).eq("user_id", joinerA.id);
  const { error } = await joinerA.client.rpc("accept_invite", { p_token: token });
  expect(error?.message).toContain("Invite has expired");
  expect(await roleOf(joinerA)).toBeUndefined();
});

it("revoked invite is refused", async () => {
  const token = await newInvite();
  const revoked = await owner.client.from("invites").update({ revoked_at: new Date().toISOString() }).eq("token", token).select();
  expect(revoked.data).toHaveLength(1);
  const { error } = await joinerA.client.rpc("accept_invite", { p_token: token });
  expect(error?.message).toContain("Invite was revoked");
});
