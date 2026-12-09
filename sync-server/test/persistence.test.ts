import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, connect, createTestUser, deleteTestUsers, sleep, startServer, waitFor, workspaceWith, type TestUser } from "./helpers";

let owner: TestUser;
let ws: string;

async function token() {
  return (await owner.client.auth.getSession()).data.session!.access_token;
}
async function newFile(name: string): Promise<string> {
  const { data } = await owner.client.from("files").insert({ workspace_id: ws, kind: "code", name }).select("id").single();
  return data!.id;
}

beforeAll(async () => {
  owner = await createTestUser("owner");
  ws = await workspaceWith(owner);
});
afterAll(() => deleteTestUsers(owner));

it("text survives a server restart", async () => {
  const fileId = await newFile("keep.py");
  const first = await startServer();
  const a = await connect(first.url, fileId, await token());
  a.doc.getText("code").insert(0, "print('still here')");
  await sleep(300);
  a.provider.destroy();
  await first.server.destroy();

  const second = await startServer();
  try {
    const b = await connect(second.url, fileId, await token());
    expect(b.doc.getText("code").toString()).toBe("print('still here')");
    b.provider.destroy();
  } finally {
    await second.server.destroy();
  }
});

it("a file deleted mid-edit is not brought back by the pending save", async () => {
  const fileId = await newFile("doomed.py");
  const { server, url } = await startServer();
  try {
    const a = await connect(url, fileId, await token());
    a.doc.getText("code").insert(0, "about to vanish");
    await owner.client.from("files").delete().eq("id", fileId);
    await sleep(3000); // longer than the save delay
    const { data } = await adminClient().from("file_content").select("file_id").eq("file_id", fileId);
    expect(data).toEqual([]);
    a.provider.destroy();

    // The server is still healthy afterwards.
    const other = await connect(url, await newFile("fine.py"), await token());
    expect(other.status).toBe("authenticated");
    other.provider.destroy();
  } finally {
    await server.destroy();
  }
});

it("saves a few seconds after typing stops, without waiting for everyone to leave", async () => {
  const fileId = await newFile("autosave.py");
  const { server, url } = await startServer();
  try {
    const a = await connect(url, fileId, await token());
    a.doc.getText("code").insert(0, "x = 1");
    await waitFor(async () => {
      const { data } = await adminClient().from("file_content").select("file_id").eq("file_id", fileId);
      return (data ?? []).length === 1;
    }, 8000);
    a.provider.destroy();
  } finally {
    await server.destroy();
  }
});
