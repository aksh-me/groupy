import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, expect, it } from "vitest";
import { authorize } from "../src/auth";
import { recheckConnections } from "../src/revocation";
import { createServer } from "../src/server";
import { connect, createTestUser, deleteTestUsers, sleep, startServer, workspaceWith, type TestUser } from "./helpers";

// A Supabase client that can't reach anything: stands in for a Supabase outage.
const UNREACHABLE = "http://127.0.0.1:9";
const unreachable = () => createClient(UNREACHABLE, "key", { auth: { persistSession: false, autoRefreshToken: false } });

let user: TestUser;
let fileId: string;
const token = async () => (await user.client.auth.getSession()).data.session!.access_token;

beforeAll(async () => {
  user = await createTestUser("resilience");
  const ws = await workspaceWith(user);
  const { data } = await user.client.from("files").insert({ workspace_id: ws, kind: "doc", name: "f" }).select("id").single();
  fileId = data!.id;
});
afterAll(() => deleteTestUsers(user));

it("authorize reports an outage as an error, not as 'not allowed'", async () => {
  await expect(authorize(await token(), fileId, unreachable())).rejects.toThrow();
});

it("a Supabase outage during a re-check keeps everyone connected", async () => {
  const { server, url } = await startServer();
  try {
    const c = await connect(url, fileId, await token());
    await recheckConnections(server.hocuspocus, unreachable());
    await sleep(1000);
    expect(c.closes).toBe(0);
    expect(c.deniedLater).toBe(false);
    c.provider.destroy();
  } finally {
    await server.destroy();
  }
});

it("a refusal during an outage is marked temporary, so the browser retries instead of locking the user out", async () => {
  const server = createServer({ port: 0, supabaseUrl: UNREACHABLE, serviceRoleKey: "key" });
  await server.listen();
  try {
    const c = await connect(`ws://127.0.0.1:${server.address.port}`, fileId, await token());
    expect(c.status).toBe("denied");
    expect(c.reason).toBe("temporary");
    c.provider.destroy();
  } finally {
    await server.destroy();
  }
});

it("once shutdown starts, re-joining editors are turned away (temporarily) and no file is loaded again", async () => {
  const { server, url } = await startServer();
  const clients = [await connect(url, fileId, await token()), await connect(url, fileId, await token())];
  clients[0]!.doc.getText("code").insert(0, "unsaved");
  await sleep(300);
  const outcome = await Promise.race([server.destroy().then(() => "stopped"), sleep(8000).then(() => "stuck")]);
  await sleep(1500); // the clients re-join on their still-open sockets
  const loadedAfterShutdown = server.hocuspocus.getDocumentsCount();
  for (const c of clients) c.provider.destroy();
  expect(outcome).toBe("stopped");
  expect(loadedAfterShutdown).toBe(0);
  for (const c of clients) expect(c.reason).toBe("temporary");
});

it("shutdown disconnects every browser, so they reconnect to the new server", async () => {
  const { server, url } = await startServer();
  const c = await connect(url, fileId, await token());
  await server.destroy();
  await sleep(500);
  const status = c.provider.configuration.websocketProvider.status;
  c.provider.destroy();
  expect(status).not.toBe("connected");
});
