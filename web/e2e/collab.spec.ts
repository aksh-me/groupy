import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { adminClient } from "../../tests/helpers/users";
import { createServer } from "../../sync-server/src/server";
import { createTestUser, deleteTestUsers, signInAs, type TestUser } from "./helpers";

// The sync server runs inside the test process, on the port the web app is told to use.
const SYNC_PORT = 1234;
let sync: ReturnType<typeof createServer> | null = null;
async function startSync() {
  sync = createServer({ port: SYNC_PORT, supabaseUrl: process.env.SUPABASE_URL!, serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY! });
  await sync.listen();
}
async function stopSync() {
  await sync?.destroy();
  sync = null;
}

let alice: TestUser, bob: TestUser, viewer: TestUser;
let ws: string;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  [alice, bob, viewer] = await Promise.all([createTestUser("alice"), createTestUser("bob"), createTestUser("viewer")]);
  const { data } = await alice.client.from("workspaces").insert({ name: "Collab test" }).select("id").single();
  ws = data!.id;
  await adminClient().from("memberships").insert([
    { workspace_id: ws, user_id: bob.id, role: "editor" },
    { workspace_id: ws, user_id: viewer.id, role: "viewer" },
  ]);
  await startSync();
});
test.afterAll(async () => {
  await stopSync();
  await deleteTestUsers(alice, bob, viewer);
});

async function newFile(kind: "doc" | "code", name: string, language?: string): Promise<string> {
  const { data } = await alice.client.from("files").insert({ workspace_id: ws, kind, name, language }).select("id").single();
  return `/w/${ws}/f/${data!.id}`;
}
const contexts: BrowserContext[] = [];
// Each test's people leave when it ends, so the next test starts with nobody connected.
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((c) => c.close()));
});
async function open(browser: Browser, user: TestUser, url: string): Promise<Page> {
  const context = await browser.newContext();
  contexts.push(context);
  const page = await context.newPage();
  await signInAs(page, user, url);
  return page;
}
const docEditor = (page: Page) => page.locator(".ProseMirror");
const codeEditor = (page: Page) => page.locator(".cm-content");
const connected = (page: Page) => expect(page.getByTestId("connection-banner")).toBeHidden({ timeout: 30_000 });

test("two people type in the same document and both see both edits", async ({ browser }) => {
  const url = await newFile("doc", "Notes");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await connected(a);
  await connected(b);
  await docEditor(a).click();
  await a.keyboard.type("Hello from Alice. ");
  await docEditor(b).click();
  await b.keyboard.press("End");
  await b.keyboard.type("Hi from Bob.");
  for (const page of [a, b]) {
    await expect(docEditor(page)).toContainText("Hello from Alice.");
    await expect(docEditor(page)).toContainText("Hi from Bob.");
  }
});

test("each sees the other's named cursor", async ({ browser }) => {
  const url = await newFile("doc", "Cursors");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await connected(a);
  await connected(b);
  await docEditor(a).click();
  await a.keyboard.type("A");
  await docEditor(b).click();
  await b.keyboard.type("B");
  await expect(a.locator(".collaboration-carets__label", { hasText: "Test bob" })).toBeVisible();
  await expect(b.locator(".collaboration-carets__label", { hasText: "Test alice" })).toBeVisible();
  await expect(a.getByTestId("presence")).toContainText("Test bob");
});

test("two people edit the same code file; Python highlighting is on", async ({ browser }) => {
  const url = await newFile("code", "main.py", "python");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await connected(a);
  await connected(b);
  await expect(codeEditor(a)).toHaveAttribute("data-language", "python");
  await codeEditor(a).click();
  await a.keyboard.type("def greet():\n");
  await codeEditor(b).click();
  await b.keyboard.press("ControlOrMeta+End");
  await b.keyboard.type("print('bob')");
  for (const page of [a, b]) {
    await expect(codeEditor(page)).toContainText("def greet():");
    await expect(codeEditor(page)).toContainText("print('bob')");
  }
});

test("viewer's editor is read-only", async ({ browser }) => {
  const url = await newFile("doc", "Read me");
  const a = await open(browser, alice, url);
  await connected(a);
  await docEditor(a).click();
  await a.keyboard.type("Written by Alice");
  const v = await open(browser, viewer, url);
  await connected(v);
  await expect(v.getByText("View only")).toBeVisible();
  await expect(docEditor(v)).toContainText("Written by Alice");
  await expect(docEditor(v)).toHaveAttribute("contenteditable", "false");
  await docEditor(v).click();
  await v.keyboard.type("VIEWER");
  await expect(docEditor(v)).not.toContainText("VIEWER");
});

test("typing while the sync server is unreachable is kept and syncs after it starts", async ({ browser }) => {
  const url = await newFile("doc", "Offline");
  await stopSync();
  try {
    const a = await open(browser, alice, url);
    await expect(a.getByTestId("connection-banner")).toContainText("Connecting");
    await docEditor(a).click();
    await a.keyboard.type("Typed while offline");
    await startSync();
    await connected(a);
    const b = await open(browser, bob, url);
    await expect(docEditor(b)).toContainText("Typed while offline", { timeout: 30_000 });
  } finally {
    if (!sync) await startSync();
  }
});

test("a Supabase outage shows Connecting (not 'no access') and the editor recovers by itself", async ({ browser }) => {
  const url = await newFile("doc", "Outage");
  await stopSync();
  // A sync server that can't reach Supabase: every check fails as "temporary".
  sync = createServer({ port: SYNC_PORT, supabaseUrl: "http://127.0.0.1:9", serviceRoleKey: "key" });
  await sync.listen();
  try {
    const a = await open(browser, alice, url);
    await expect(a.getByTestId("connection-banner")).toContainText("Connecting");
    await a.waitForTimeout(4000); // long enough for a refusal to have locked the user out
    await expect(a.getByTestId("connection-banner")).toContainText("Connecting");
    await docEditor(a).click();
    await a.keyboard.type("Typed during the outage");
    await stopSync();
    await startSync();
    await connected(a);
    const b = await open(browser, bob, url);
    await expect(docEditor(b)).toContainText("Typed during the outage", { timeout: 30_000 });
  } finally {
    if (!sync) await startSync();
  }
});

test('image over 5 MB shows "Images must be 5 MB or smaller"', async ({ browser }) => {
  const url = await newFile("doc", "Pictures");
  const a = await open(browser, alice, url);
  await connected(a);
  await a.getByLabel("Insert image").setInputFiles({
    name: "huge.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(a.getByText("Images must be 5 MB or smaller")).toBeVisible();
});
