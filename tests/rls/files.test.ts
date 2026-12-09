import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, viewer: TestUser;
let ws: string;

beforeAll(async () => {
  [owner, editor, viewer] = await Promise.all(["owner", "editor", "viewer"].map((l) => createTestUser(l)));
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }, { user: viewer, role: "viewer" }]);
});
afterAll(() => deleteTestUsers(owner, editor, viewer));

it("editor creates, renames and deletes files", async () => {
  const created = await editor.client.from("files").insert({ workspace_id: ws, kind: "code", name: "main.py", language: "python" }).select("id").single();
  expect(created.error).toBeNull();
  const id = created.data!.id;
  const renamed = await editor.client.from("files").update({ name: "app.py" }).eq("id", id).select();
  expect(renamed.data).toHaveLength(1);
  const deleted = await editor.client.from("files").delete().eq("id", id).select();
  expect(deleted.data).toHaveLength(1);
});

it("viewer reads files but can't create, rename or delete", async () => {
  const { data: file } = await owner.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "Report" }).select("id").single();
  const read = await viewer.client.from("files").select("name").eq("id", file!.id);
  expect(read.data).toEqual([{ name: "Report" }]);

  expect((await viewer.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "Mine" })).error).not.toBeNull();
  expect((await viewer.client.from("files").update({ name: "X" }).eq("id", file!.id).select()).data).toEqual([]);
  expect((await viewer.client.from("files").delete().eq("id", file!.id).select()).data).toEqual([]);
});

it("rejects blank names and unknown kinds", async () => {
  expect((await editor.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "  " })).error).not.toBeNull();
  expect((await editor.client.from("files").insert({ workspace_id: ws, kind: "pdf", name: "x" })).error).not.toBeNull();
});

it("only the service role (the sync server) can read or write file content", async () => {
  const { data: file } = await owner.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "Secret" }).select("id").single();
  const admin = adminClient();
  expect((await admin.from("file_content").insert({ file_id: file!.id, yjs_state: "AAA=" })).error).toBeNull();

  expect((await owner.client.from("file_content").select("*").eq("file_id", file!.id)).data ?? []).toEqual([]);
  expect((await owner.client.from("file_content").upsert({ file_id: file!.id, yjs_state: "BBB=" })).error).not.toBeNull();
});

it("deleting a file deletes its content", async () => {
  const { data: file } = await owner.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "Gone" }).select("id").single();
  const admin = adminClient();
  await admin.from("file_content").insert({ file_id: file!.id, yjs_state: "AAA=" });
  await owner.client.from("files").delete().eq("id", file!.id);
  expect((await admin.from("file_content").select("file_id").eq("file_id", file!.id)).data).toEqual([]);
});
