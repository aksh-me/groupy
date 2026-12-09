import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, viewer: TestUser, outsider: TestUser;
let ws: string;

beforeAll(async () => {
  [owner, editor, viewer, outsider] = await Promise.all(
    ["owner", "editor", "viewer", "outsider"].map((l) => createTestUser(l)),
  );
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }, { user: viewer, role: "viewer" }]);
});
afterAll(() => deleteTestUsers(owner, editor, viewer, outsider));

const roleOf = async (user: TestUser) =>
  (await owner.client.from("memberships").select("role").eq("workspace_id", ws).eq("user_id", user.id).maybeSingle()).data?.role;

it("outsider can't add themselves to a workspace", async () => {
  const { error } = await outsider.client.from("memberships").insert({ workspace_id: ws, user_id: outsider.id, role: "editor" });
  expect(error).not.toBeNull();
});

it("nobody but the owner can change roles", async () => {
  const promote = await editor.client.from("memberships").update({ role: "owner" }).eq("workspace_id", ws).eq("user_id", editor.id).select();
  expect(promote.data ?? []).toEqual([]);
  const demote = await editor.client.from("memberships").update({ role: "viewer" }).eq("workspace_id", ws).eq("user_id", viewer.id).select();
  expect(demote.data).toEqual([]);
  expect(await roleOf(editor)).toBe("editor");
});

it("owner changes a member's role", async () => {
  const { data } = await owner.client.from("memberships").update({ role: "editor" }).eq("workspace_id", ws).eq("user_id", viewer.id).select();
  expect(data).toHaveLength(1);
  expect(await roleOf(viewer)).toBe("editor");
  await owner.client.from("memberships").update({ role: "viewer" }).eq("workspace_id", ws).eq("user_id", viewer.id);
});

it("cannot create a second owner", async () => {
  const { error } = await owner.client.from("memberships").update({ role: "owner" }).eq("workspace_id", ws).eq("user_id", editor.id);
  expect(error).not.toBeNull();
  expect(await roleOf(editor)).toBe("editor");
});

it("owner cannot leave or demote themselves", async () => {
  const left = await owner.client.from("memberships").delete().eq("workspace_id", ws).eq("user_id", owner.id).select();
  expect(left.data).toEqual([]);
  const demoted = await owner.client.from("memberships").update({ role: "editor" }).eq("workspace_id", ws).eq("user_id", owner.id).select();
  expect(demoted.data ?? []).toEqual([]);
  expect(await roleOf(owner)).toBe("owner");
});

it("a member can leave", async () => {
  const { data } = await viewer.client.from("memberships").delete().eq("workspace_id", ws).eq("user_id", viewer.id).select();
  expect(data).toHaveLength(1);
  expect(await roleOf(viewer)).toBeUndefined();
});

it("a member can't remove someone else", async () => {
  const { data } = await editor.client.from("memberships").delete().eq("workspace_id", ws).eq("user_id", owner.id).select();
  expect(data).toEqual([]);
});

it("owner can remove a member", async () => {
  const { data } = await owner.client.from("memberships").delete().eq("workspace_id", ws).eq("user_id", editor.id).select();
  expect(data).toHaveLength(1);
});
