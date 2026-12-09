import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, viewer: TestUser, outsider: TestUser;
let ws: string;
const png = new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: "image/png" });
const images = (u: TestUser) => u.client.storage.from("images");

beforeAll(async () => {
  [owner, editor, viewer, outsider] = await Promise.all([
    createTestUser("owner"), createTestUser("editor"), createTestUser("viewer"), createTestUser("outsider"),
  ]);
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }, { user: viewer, role: "viewer" }]);
});
afterAll(() => deleteTestUsers(owner, editor, viewer, outsider));

it("an editor uploads an image and every member can read it", async () => {
  const path = `${ws}/${crypto.randomUUID()}.png`;
  expect((await images(editor).upload(path, png, { contentType: "image/png" })).error).toBeNull();
  expect((await images(viewer).download(path)).error).toBeNull();
});

it("an outsider cannot read another workspace's image", async () => {
  const path = `${ws}/${crypto.randomUUID()}.png`;
  await images(owner).upload(path, png, { contentType: "image/png" });
  expect((await images(outsider).download(path)).data).toBeNull();
  expect((await images(outsider).createSignedUrl(path, 60)).data).toBeNull();
});

it("a viewer cannot upload", async () => {
  const { error } = await images(viewer).upload(`${ws}/${crypto.randomUUID()}.png`, png, { contentType: "image/png" });
  expect(error).not.toBeNull();
});

it("nobody can upload outside a workspace folder they belong to", async () => {
  expect((await images(outsider).upload(`${ws}/${crypto.randomUUID()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
  expect((await images(editor).upload(`loose-${crypto.randomUUID()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
});
