import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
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
  const { data } = await alice.client.from("workspaces").insert({ name: "Versions test" }).select("id").single();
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
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((c) => c.close()));
  if (!sync) await startSync();
});
async function open(browser: Browser, user: TestUser, url: string, { connected = true } = {}): Promise<Page> {
  const context = await browser.newContext();
  contexts.push(context);
  const page = await context.newPage();
  await signInAs(page, user, url);
  if (connected) await expect(page.getByTestId("connection-banner")).toBeHidden({ timeout: 30_000 });
  return page;
}
const docEditor = (page: Page) => page.locator(".ProseMirror");
const codeEditor = (page: Page) => page.locator(".cm-content");
const panel = (page: Page) => page.getByRole("complementary", { name: "Comments and versions" });

const versionsTab = (page: Page) => panel(page).getByRole("tab", { name: "Versions" }).click();
/** The row of the version with exactly this name. */
const row = (page: Page, name: string) => panel(page).getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
const saveButton = (page: Page) => panel(page).getByRole("button", { name: "Save version" });

async function saveVersion(page: Page, name: string) {
  await panel(page).getByLabel("Name this version").fill(name);
  await expect(saveButton(page)).toBeEnabled(); // off until the file has loaded
  await page.keyboard.press("Enter");
  await expect(row(page, name)).toBeVisible();
}
/** Replaces everything in the editor, keeping it focused. */
async function retype(page: Page, editor: Locator, text: string) {
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.press("Delete");
  if (text) await page.keyboard.insertText(text);
}

test("alice saves a version; bob sees it without reloading", async ({ browser }) => {
  const url = await newFile("doc", "V1");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await retype(a, docEditor(a), "First draft");
  await versionsTab(a);
  await versionsTab(b);
  await expect(panel(b)).toContainText("No saved versions yet.");
  await saveVersion(a, "Draft 1");
  await expect(row(b, "Draft 1")).toContainText("Test alice");
  await expect(row(a, "Draft 1")).toContainText("You");
  await expect(panel(a).getByLabel("Name this version")).toHaveValue("");
});

test("a viewer sees Compare but not Save or Restore", async ({ browser }) => {
  const url = await newFile("doc", "V2");
  const a = await open(browser, alice, url);
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await expect(row(a, "Draft 1").getByRole("button", { name: "Restore" })).toBeVisible();
  const v = await open(browser, viewer, url);
  await versionsTab(v);
  await expect(row(v, "Draft 1").getByRole("button", { name: "Compare" })).toBeVisible();
  await expect(saveButton(v)).toHaveCount(0);
  await expect(panel(v).getByLabel("Name this version")).toHaveCount(0);
  await expect(panel(v).getByRole("button", { name: "Restore" })).toHaveCount(0);
});

test("saving waits until the file has loaded", async ({ browser }) => {
  const url = await newFile("doc", "V3");
  await stopSync();
  const a = await open(browser, alice, url, { connected: false });
  await versionsTab(a);
  await panel(a).getByLabel("Name this version").fill("Too early");
  await expect(saveButton(a)).toBeDisabled();
  await startSync();
  await expect(saveButton(a)).toBeEnabled({ timeout: 30_000 });
});

test("a blank name can't be saved, and one that is too long says so", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "V4"));
  await versionsTab(a);
  const name = panel(a).getByLabel("Name this version");
  await name.fill("   ");
  await expect(saveButton(a)).toBeDisabled();
  await name.fill("a".repeat(101));
  await saveButton(a).click();
  await expect(panel(a).getByRole("alert")).toHaveText("Name must be 100 characters or fewer");
  await expect(name).toHaveValue("a".repeat(101));
});
