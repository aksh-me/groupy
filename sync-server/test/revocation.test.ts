import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, connect, createTestUser, deleteTestUsers, sleep, startServer, waitFor, workspaceWith, type Client, type TestUser } from "./helpers";

let owner: TestUser;
let ws: string;
let url: string;
let stop: () => Promise<void>;
const clients: Client[] = [];

const tokenOf = async (u: TestUser) => (await u.client.auth.getSession()).data.session!.access_token;
async function open(user: TestUser, fileId: string) {
  const c = await connect(url, fileId, await tokenOf(user));
  clients.push(c);
  return c;
}
async function newFile(): Promise<string> {
  const { data } = await owner.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "f" }).select("id").single();
  return data!.id;
}
async function addMember(role: "editor" | "viewer") {
  const user = await createTestUser(role);
  await adminClient().from("memberships").insert({ workspace_id: ws, user_id: user.id, role });
  return user;
}

beforeAll(async () => {
  owner = await createTestUser("owner");
  ws = await workspaceWith(owner);
  // A long periodic check, so these tests prove the server reacts to changes right away.
  const started = await startServer({ recheckMs: 60_000 });
  url = started.url;
  stop = () => started.server.destroy();
  await sleep(1500); // let the server's change feed subscribe
});
afterAll(async () => {
  for (const c of clients) c.provider.destroy();
  await stop?.();
  await deleteTestUsers(owner);
});

it("a removed member is cut off within 5 seconds", async () => {
  const fileId = await newFile();
  const member = await addMember("editor");
  try {
    const c = await open(member, fileId);
    expect(c.status).toBe("authenticated");
    await owner.client.from("memberships").delete().eq("workspace_id", ws).eq("user_id", member.id);
    await waitFor(() => c.deniedLater, 5000);
  } finally {
    await deleteTestUsers(member);
  }
});

it("an editor made viewer can no longer change the text within 5 seconds", async () => {
  const fileId = await newFile();
  const member = await addMember("editor");
  try {
    const c = await open(member, fileId);
    const watcher = await open(owner, fileId);
    expect(c.scope).toBe("read-write");
    await owner.client.from("memberships").update({ role: "viewer" }).eq("workspace_id", ws).eq("user_id", member.id);
    await waitFor(() => c.scope === "readonly", 5000);

    c.doc.getText("code").insert(0, "SNEAKY");
    await sleep(1000);
    expect(watcher.doc.getText("code").toString()).not.toContain("SNEAKY");
  } finally {
    await deleteTestUsers(member);
  }
});

it("deleting a file closes everyone's connection to it", async () => {
  const fileId = await newFile();
  const c = await open(owner, fileId);
  await owner.client.from("files").delete().eq("id", fileId);
  await waitFor(() => c.deniedLater, 5000);
});

it("a signed-out session is dropped at the next periodic check", async () => {
  const quick = await startServer({ recheckMs: 1000 });
  const member = await addMember("editor");
  try {
    const fileId = await newFile();
    const token = await tokenOf(member);
    const c = await connect(quick.url, fileId, token);
    clients.push(c);
    expect(c.status).toBe("authenticated");
    await adminClient().auth.admin.signOut(token, "global");
    await waitFor(() => c.deniedLater, 5000);
  } finally {
    await quick.server.destroy();
    await deleteTestUsers(member);
  }
});
