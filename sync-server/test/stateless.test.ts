import { afterAll, beforeAll, expect, it } from "vitest";
import { COMMENTS_CHANGED } from "@groupy/shared";
import { adminClient, connect, createTestUser, deleteTestUsers, sleep, startServer, workspaceWith, type Client, type TestUser } from "./helpers";

let owner: TestUser;
let viewer: TestUser;
let other: TestUser;
let ws: string;
let url: string;
let server: Awaited<ReturnType<typeof startServer>>["server"];
const clients: Client[] = [];

const tokenOf = async (u: TestUser) => (await u.client.auth.getSession()).data.session!.access_token;
async function newFile(): Promise<string> {
  const { data } = await owner.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "f" }).select("id").single();
  return data!.id;
}
async function open(user: TestUser, fileId: string, got: string[] = []) {
  const c = await connect(url, fileId, await tokenOf(user), (p) => got.push(p));
  clients.push(c);
  return c;
}

beforeAll(async () => {
  owner = await createTestUser("owner");
  viewer = await createTestUser("viewer");
  other = await createTestUser("other");
  ws = await workspaceWith(owner, [{ user: viewer, role: "viewer" }, { user: other, role: "editor" }]);
  const started = await startServer({ recheckMs: 60_000 });
  url = started.url;
  server = started.server;
});
afterAll(async () => {
  for (const c of clients) c.provider.destroy();
  await server?.destroy();
  await deleteTestUsers(owner, viewer, other);
});

it("a comments-changed ping reaches the other people in the file only", async () => {
  const f1 = await newFile();
  const f2 = await newFile();
  const a: string[] = [], b: string[] = [], c: string[] = [];
  const A = await open(owner, f1, a);
  await open(other, f1, b);
  await open(viewer, f2, c);
  A.provider.sendStateless(COMMENTS_CHANGED);
  await sleep(1500);
  expect(b).toEqual([COMMENTS_CHANGED]);
  expect(a).toEqual([]);
  expect(c).toEqual([]);
});

it("a viewer's ping is relayed too", async () => {
  const f = await newFile();
  const got: string[] = [];
  await open(owner, f, got);
  const V = await open(viewer, f);
  V.provider.sendStateless(COMMENTS_CHANGED);
  await sleep(1500);
  expect(got).toEqual([COMMENTS_CHANGED]);
});

it("other stateless payloads are dropped", async () => {
  const f = await newFile();
  const got: string[] = [];
  const A = await open(owner, f);
  await open(other, f, got);
  A.provider.sendStateless("hello");
  await sleep(1000);
  expect(got).toEqual([]);
});

it("a renewed token for the same user replaces the stored one without a reconnect", async () => {
  const f = await newFile();
  const A = await open(owner, f);
  await sleep(1100); // a new login in a later second gets a different token
  const { data } = await owner.client.auth.signInWithPassword({ email: owner.email, password: owner.password });
  const fresh = data.session!.access_token;
  A.provider.configuration.token = fresh;
  await A.provider.sendToken();
  const stored = () => server.hocuspocus.documents.get(f)!.getConnections()[0]!.context.token;
  const until = Date.now() + 2000;
  while (stored() !== fresh && Date.now() < until) await sleep(50);
  expect(stored()).toBe(fresh);
  expect(A.closes).toBe(0);
});

it("a token for another user closes the connection", async () => {
  const f = await newFile();
  const A = await open(owner, f);
  A.provider.configuration.token = await tokenOf(other);
  await A.provider.sendToken();
  await sleep(1500);
  expect(A.closes).toBeGreaterThanOrEqual(1);
});
