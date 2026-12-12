import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, createTestUser, deleteTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, viewer: TestUser, outsider: TestUser;
let ws: string, docId: string, codeId: string;

const docVersion = { name: "Draft 1", content: { type: "doc", content: [] }, plain_text: "" };
const codeVersion = { name: "Draft 1", content: null, plain_text: "print(1)" };

async function newFile(kind: "doc" | "code", name: string): Promise<string> {
  const row = { workspace_id: ws, kind, name, language: kind === "code" ? "python" : null };
  const { data, error } = await owner.client.from("files").insert(row).select("id").single();
  if (error) throw error;
  return data.id;
}
const save = (user: TestUser, row: object) => user.client.from("versions").insert(row).select().single();
/** What is really stored, past the security rules. */
const stored = (id: string) => adminClient().from("versions").select("name, created_by, author_name").eq("id", id);

beforeAll(async () => {
  [owner, editor, viewer, outsider] = await Promise.all(["owner", "editor", "viewer", "outsider"].map((l) => createTestUser(l)));
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }, { user: viewer, role: "viewer" }]);
  docId = await newFile("doc", "Doc");
  codeId = await newFile("code", "main.py");
});
afterAll(() => deleteTestUsers(owner, editor, viewer, outsider));

it("editor saves a version; author and name come from the login", async () => {
  const { data, error } = await save(editor, { file_id: docId, ...docVersion, created_by: owner.id, author_name: "Fake" });
  expect(error).toBeNull();
  expect(data).toMatchObject({ created_by: editor.id, author_name: "Test editor", is_automatic: false });
});

it("viewer reads versions but can't save one", async () => {
  const { data } = await save(owner, { file_id: docId, ...docVersion });
  expect((await viewer.client.from("versions").select("id").eq("id", data!.id)).data).toHaveLength(1);
  expect((await save(viewer, { file_id: docId, ...docVersion })).error).not.toBeNull();
});

it("outsider can't read or save", async () => {
  const { data } = await save(owner, { file_id: docId, ...docVersion });
  expect((await outsider.client.from("versions").select("id").eq("id", data!.id)).data).toEqual([]);
  expect((await save(outsider, { file_id: docId, ...docVersion })).error).not.toBeNull();
});

it("nobody can change or delete a version, not even the owner", async () => {
  const { data } = await save(owner, { file_id: docId, ...docVersion });
  expect((await owner.client.from("versions").update({ name: "x" }).eq("id", data!.id)).error).not.toBeNull();
  expect((await owner.client.from("versions").delete().eq("id", data!.id)).error).not.toBeNull();
  expect((await stored(data!.id)).data).toEqual([{ name: "Draft 1", created_by: owner.id, author_name: "Test owner" }]);
});

it("names are 1 to 120 characters, trimmed", async () => {
  for (const name of ["", "  ", " x", "a".repeat(121)]) {
    expect((await save(editor, { file_id: docId, ...docVersion, name })).error?.message, JSON.stringify(name)).toContain("versions_name_check");
  }
  expect((await save(editor, { file_id: docId, ...docVersion, name: "a".repeat(120) })).error).toBeNull();
});

it("a save over the size limit is refused", async () => {
  const over = await save(editor, { file_id: codeId, ...codeVersion, plain_text: "a".repeat(1_048_577) });
  expect(over.error?.message).toContain("versions_size_check");
  expect((await save(editor, { file_id: codeId, ...codeVersion, plain_text: "a".repeat(1_048_576) })).error).toBeNull();
});

it("a document needs its content; code doesn't have any", async () => {
  expect((await save(editor, { file_id: docId, ...docVersion, content: null })).error?.message).toContain("Invalid version");
  expect((await save(editor, { file_id: codeId, ...codeVersion })).error).toBeNull();
  expect((await save(editor, { file_id: codeId, ...codeVersion, content: { type: "doc" } })).error?.message).toContain("Invalid version");
});

it("deleting the file deletes its versions", async () => {
  const file = await newFile("doc", "Temp");
  const { data } = await save(owner, { file_id: file, ...docVersion });
  expect((await stored(data!.id)).data).toHaveLength(1);
  await owner.client.from("files").delete().eq("id", file);
  expect((await stored(data!.id)).data).toEqual([]);
});

it("history outlives its author", async () => {
  const leaver = await createTestUser("leaver");
  await adminClient().from("memberships").insert({ workspace_id: ws, user_id: leaver.id, role: "editor" });
  const { data, error } = await save(leaver, { file_id: docId, ...docVersion });
  expect(error).toBeNull();
  await deleteTestUser(leaver.id);
  expect((await stored(data!.id)).data).toEqual([{ name: "Draft 1", created_by: null, author_name: "Test leaver" }]);
});
