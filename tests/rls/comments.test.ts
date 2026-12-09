import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, viewer: TestUser, outsider: TestUser;
let ws: string, fileId: string;

const anchor = { anchor_start: "AAA=", anchor_end: "BBB=", quoted_text: "hello" };

async function newFile(name = "Doc"): Promise<string> {
  const { data, error } = await owner.client.from("files").insert({ workspace_id: ws, kind: "doc", name }).select("id").single();
  if (error) throw error;
  return data.id;
}
async function newThread(user: TestUser, file = fileId, body = "root"): Promise<string> {
  const { data, error } = await user.client.from("comments").insert({ file_id: file, body, ...anchor }).select("id").single();
  if (error) throw error;
  return data.id;
}

beforeAll(async () => {
  [owner, editor, viewer, outsider] = await Promise.all(["owner", "editor", "viewer", "outsider"].map((l) => createTestUser(l)));
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }, { user: viewer, role: "viewer" }]);
  fileId = await newFile();
});
afterAll(() => deleteTestUsers(owner, editor, viewer, outsider));

it("viewer posts a thread and a reply; author and name come from the login, not the request", async () => {
  const root = await viewer.client.from("comments")
    .insert({ file_id: fileId, body: "hi", ...anchor, author_id: owner.id, author_name: "Fake" }).select().single();
  expect(root.error).toBeNull();
  expect(root.data!.author_id).toBe(viewer.id);
  expect(root.data!.author_name).toBe("Test viewer");

  const reply = await viewer.client.from("comments")
    .insert({ file_id: fileId, thread_id: root.data!.id, body: "again", author_id: owner.id, author_name: "Fake" }).select().single();
  expect(reply.error).toBeNull();
  expect(reply.data!.author_id).toBe(viewer.id);
  expect(reply.data!.author_name).toBe("Test viewer");
});

it("outsider can't read, post or resolve", async () => {
  const id = await newThread(owner);
  expect((await outsider.client.from("comments").select("id").eq("id", id)).data).toEqual([]);
  expect((await outsider.client.from("comments").insert({ file_id: fileId, body: "x", ...anchor })).error).not.toBeNull();
  const r = await outsider.client.rpc("set_thread_resolved", { p_thread: id, p_resolved: true });
  expect(r.error?.message).toContain("Not allowed");
});

it("editor can't edit someone else's message; author can, and edited_at is set", async () => {
  const id = await newThread(owner);
  expect((await editor.client.from("comments").update({ body: "hacked" }).eq("id", id).select()).data).toEqual([]);
  const mine = await owner.client.from("comments").update({ body: "edited" }).eq("id", id).select().single();
  expect(mine.error).toBeNull();
  expect(mine.data!.body).toBe("edited");
  expect(mine.data!.edited_at).not.toBeNull();
});

it("nobody can set resolved or anchors with a plain update", async () => {
  const id = await newThread(owner);
  expect((await owner.client.from("comments").update({ resolved: true }).eq("id", id)).error).not.toBeNull();
  expect((await owner.client.from("comments").update({ anchor_start: "ZZZ=" }).eq("id", id)).error).not.toBeNull();
});

it("any member, viewer included, resolves and reopens through set_thread_resolved", async () => {
  const id = await newThread(owner);
  const read = async () => (await owner.client.from("comments").select("resolved").eq("id", id).single()).data!.resolved;
  expect((await viewer.client.rpc("set_thread_resolved", { p_thread: id, p_resolved: true })).error).toBeNull();
  expect(await read()).toBe(true);
  expect((await viewer.client.rpc("set_thread_resolved", { p_thread: id, p_resolved: false })).error).toBeNull();
  expect(await read()).toBe(false);
});

it("resolving a thread that was just deleted is a no-op, not an error", async () => {
  const id = await newThread(owner);
  expect((await owner.client.from("comments").delete().eq("id", id).select()).data).toHaveLength(1);
  expect((await viewer.client.rpc("set_thread_resolved", { p_thread: id, p_resolved: true })).error).toBeNull();
});

it("owner deletes anyone's message; editor can't; deleting a root deletes its replies", async () => {
  const id = await newThread(viewer);
  expect((await editor.client.from("comments").delete().eq("id", id).select()).data).toEqual([]);
  const reply = await editor.client.from("comments").insert({ file_id: fileId, thread_id: id, body: "r" }).select("id").single();
  expect(reply.error).toBeNull();
  expect((await owner.client.from("comments").delete().eq("id", id).select()).data).toHaveLength(1);
  expect((await adminClient().from("comments").select("id").eq("id", reply.data!.id)).data).toEqual([]);
});

it("refuses blank, 2001-char bodies, anchors on replies, and replies across files", async () => {
  const root = await newThread(owner);
  const other = await newFile("Other");
  const post = (row: object) => editor.client.from("comments").insert(row);
  expect((await post({ file_id: fileId, body: "   ", ...anchor })).error).not.toBeNull();
  expect((await post({ file_id: fileId, body: "\n\t ", ...anchor })).error).not.toBeNull();
  expect((await post({ file_id: fileId, body: "ok", ...anchor, quoted_text: "" })).error).not.toBeNull();
  expect((await post({ file_id: fileId, body: "ok", ...anchor, anchor_start: "A".repeat(1001) })).error).not.toBeNull();
  expect((await post({ file_id: fileId, body: "a".repeat(2001), ...anchor })).error).not.toBeNull();
  expect((await post({ file_id: fileId, body: "ok", ...anchor, quoted_text: "q".repeat(501) })).error).not.toBeNull();
  expect((await post({ file_id: fileId, body: "ok", anchor_start: "AAA=" })).error).not.toBeNull(); // root without full anchor
  expect((await post({ file_id: fileId, thread_id: root, body: "ok", ...anchor })).error).not.toBeNull(); // reply with anchor
  expect((await post({ file_id: other, thread_id: root, body: "ok" })).error).not.toBeNull(); // reply across files
  const reply = await post({ file_id: fileId, thread_id: root, body: "ok" }).select("id").single();
  expect(reply.error).toBeNull();
  expect((await post({ file_id: fileId, thread_id: reply.data!.id, body: "nested" })).error).not.toBeNull(); // reply to a reply
});

it("deleting the file deletes its comments", async () => {
  const file = await newFile("Temp");
  const id = await newThread(owner, file);
  await owner.client.from("files").delete().eq("id", file);
  expect((await adminClient().from("comments").select("id").eq("id", id)).data).toEqual([]);
});
