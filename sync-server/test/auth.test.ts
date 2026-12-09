import { afterAll, beforeAll, expect, it } from "vitest";
import {
  adminClient, connect, createTestUser, deleteTestUsers, sleep, startServer, waitFor, workspaceWith, type Client, type TestUser,
} from "./helpers";

let owner: TestUser, editor: TestUser, viewer: TestUser, outsider: TestUser;
let fileId: string;
let url: string;
let stop: () => Promise<void>;
const clients: Client[] = [];

async function tokenOf(user: TestUser): Promise<string> {
  return (await user.client.auth.getSession()).data.session!.access_token;
}
async function open(user: TestUser, id = fileId): Promise<Client> {
  const c = await connect(url, id, await tokenOf(user));
  clients.push(c);
  return c;
}

beforeAll(async () => {
  [owner, editor, viewer, outsider] = await Promise.all([
    createTestUser("owner"), createTestUser("editor"), createTestUser("viewer"), createTestUser("outsider"),
  ]);
  const ws = await workspaceWith(owner, [{ user: editor, role: "editor" }, { user: viewer, role: "viewer" }]);
  const { data } = await owner.client.from("files").insert({ workspace_id: ws, kind: "code", name: "main.py" }).select("id").single();
  fileId = data!.id;
  const started = await startServer();
  url = started.url;
  stop = () => started.server.destroy();
});
afterAll(async () => {
  for (const c of clients) c.provider.destroy();
  await stop?.();
  await deleteTestUsers(owner, editor, viewer, outsider);
});

it("an outsider is refused", async () => {
  expect((await open(outsider)).status).toBe("denied");
});

it("a garbage token is refused", async () => {
  const c = await connect(url, fileId, "not-a-real-token");
  clients.push(c);
  expect(c.status).toBe("denied");
});

it("a token from a signed-out session is refused", async () => {
  const user = await createTestUser("signedout");
  try {
    const ws = await workspaceWith(user);
    const { data } = await user.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "x" }).select("id").single();
    const token = await tokenOf(user);
    await adminClient().auth.admin.signOut(token, "global");
    const c = await connect(url, data!.id, token);
    clients.push(c);
    expect(c.status).toBe("denied");
  } finally {
    await deleteTestUsers(user);
  }
});

it("an unknown or malformed file id is refused", async () => {
  expect((await open(editor, "00000000-0000-0000-0000-000000000000")).status).toBe("denied");
  expect((await open(editor, "not-a-uuid")).status).toBe("denied");
});

it("an editor connects with read-write access", async () => {
  const c = await open(editor);
  expect(c.status).toBe("authenticated");
  expect(c.scope).toBe("read-write");
});

it("a viewer connects read-only and their edits never reach anyone", async () => {
  const v = await open(viewer);
  expect(v.scope).toBe("readonly");
  const e = await open(editor);
  v.doc.getText("code").insert(0, "VIEWER WAS HERE");
  await sleep(1000);
  expect(e.doc.getText("code").toString()).not.toContain("VIEWER WAS HERE");
});

it("two editors typing at once end up with the same text", async () => {
  const a = await open(editor);
  const b = await open(owner);
  a.doc.getText("code").insert(0, "print('from a')\n");
  b.doc.getText("code").insert(0, "print('from b')\n");
  await waitFor(() => a.doc.getText("code").toString() === b.doc.getText("code").toString());
  const text = a.doc.getText("code").toString();
  expect(text).toContain("from a");
  expect(text).toContain("from b");
});
