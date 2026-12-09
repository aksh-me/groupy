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
  const { data } = await alice.client.from("workspaces").insert({ name: "Comments test" }).select("id").single();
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
async function open(browser: Browser, user: TestUser, url: string): Promise<Page> {
  const context = await browser.newContext();
  contexts.push(context);
  const page = await context.newPage();
  await signInAs(page, user, url);
  await expect(page.getByTestId("connection-banner")).toBeHidden({ timeout: 30_000 });
  return page;
}
const docEditor = (page: Page) => page.locator(".ProseMirror");
const codeEditor = (page: Page) => page.locator(".cm-content");
const panel = (page: Page) => page.getByRole("complementary", { name: "Comments and versions" });
const bubble = (page: Page) => panel(page).getByRole("article");

/** Alice types a sentence in a new doc and both people open it. */
async function docWithText(browser: Browser, name: string, text: string, who: TestUser[] = [bob]) {
  const url = await newFile("doc", name);
  const a = await open(browser, alice, url);
  await docEditor(a).click();
  await a.keyboard.type(text);
  const others = await Promise.all(who.map((u) => open(browser, u, url)));
  for (const p of others) await expect(docEditor(p)).toContainText(text);
  return { a, others, url };
}
/** Selects the first paragraph (triple click), presses Comment and sends the message. */
async function commentOnParagraph(page: Page, message: string) {
  await docEditor(page).locator("p").first().click({ clickCount: 3 });
  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await page.getByPlaceholder("Write a comment…").fill(message);
  await page.keyboard.press("Enter");
  await expect(bubble(page).getByText(message)).toBeVisible();
}

test("alice comments on a sentence; bob sees the thread and highlight without reloading", async ({ browser }) => {
  const { a, others: [b] } = await docWithText(browser, "C1", "The quick brown fox.");
  await commentOnParagraph(a, "Nice fox");
  await expect(bubble(b).getByText("Nice fox")).toBeVisible();
  await expect(bubble(b).getByText("“The quick brown fox.”")).toBeVisible();
  await expect(docEditor(b).locator("[data-thread]").first()).toContainText("The quick brown fox.");
  await expect(b.getByRole("button", { name: /^Comments\s*1$/ })).toBeVisible();
});

test("bob replies and resolves; alice sees the reply, then the thread folds into '1 resolved', and Reopen brings it back", async ({ browser }) => {
  const { a, others: [b] } = await docWithText(browser, "C2", "Reply to me.");
  await commentOnParagraph(a, "First message");
  await expect(bubble(b).getByText("First message")).toBeVisible();
  await b.getByPlaceholder("Reply…").fill("Bob's reply");
  await b.keyboard.press("Enter");
  await expect(bubble(a).getByText("Bob's reply")).toBeVisible();
  await b.getByRole("button", { name: "Resolve" }).click();
  await expect(panel(a).getByRole("button", { name: /1 resolved/ })).toBeVisible();
  await expect(bubble(a)).toHaveCount(0);
  await panel(a).getByRole("button", { name: /1 resolved/ }).click();
  await panel(a).getByRole("button", { name: "Reopen" }).click();
  await expect(bubble(a).getByText("First message")).toBeVisible();
  await expect(bubble(a).getByText("Bob's reply")).toBeVisible();
  await expect(panel(a).getByRole("button", { name: /resolved/ })).toBeHidden();
  await expect(bubble(b).getByText("First message")).toBeVisible();
});

test("a viewer selects text, gets the Comment button, and posts a thread", async ({ browser }) => {
  const { a, others: [v] } = await docWithText(browser, "C3", "Viewers may speak.", [viewer]);
  await expect(docEditor(v)).toHaveAttribute("contenteditable", "false");
  await commentOnParagraph(v, "From the viewer");
  await expect(bubble(a).getByText("From the viewer")).toBeVisible();
});

test("a selection across two paragraphs quotes both lines and highlights both", async ({ browser }) => {
  const url = await newFile("doc", "C4");
  const a = await open(browser, alice, url);
  await docEditor(a).click();
  await a.keyboard.type("First line here");
  await a.keyboard.press("Enter");
  await a.keyboard.type("Second line here");
  await a.keyboard.press("ControlOrMeta+a");
  await a.getByRole("button", { name: "Comment", exact: true }).click();
  await a.getByPlaceholder("Write a comment…").fill("Both lines");
  await a.keyboard.press("Enter");
  const card = bubble(a);
  await expect(card).toContainText("First line here");
  await expect(card).toContainText("Second line here");
  // The quote keeps the paragraph break instead of flattening it to a space.
  expect(await card.locator(".line-clamp-3").first().innerText()).toContain("First line here\nSecond line here");
  const paragraphs = docEditor(a).locator("p");
  await expect(paragraphs.nth(0).locator("[data-thread]")).toHaveText("First line here");
  await expect(paragraphs.nth(1).locator("[data-thread]")).toHaveText("Second line here");
});

test("deleting part of the text keeps the highlight; deleting all of it tags 'text was deleted'", async ({ browser }) => {
  const url = await newFile("doc", "C5");
  const a = await open(browser, alice, url);
  await docEditor(a).click();
  await a.keyboard.type("one two three");
  // Select "two three" (9 characters) from the end of the line.
  for (let i = 0; i < 9; i++) await a.keyboard.press("Shift+ArrowLeft");
  await a.getByRole("button", { name: "Comment", exact: true }).click();
  await a.getByPlaceholder("Write a comment…").fill("Part");
  await a.keyboard.press("Enter");
  await expect(docEditor(a).locator("[data-thread]")).toHaveText("two three");
  await docEditor(a).click();
  await a.keyboard.press("ControlOrMeta+End");
  for (let i = 0; i < 5; i++) await a.keyboard.press("Backspace");
  await expect(docEditor(a).locator("[data-thread]")).toHaveText("two ");
  await expect(bubble(a).getByText("text was deleted")).toBeHidden();
  await a.keyboard.press("ControlOrMeta+a");
  await a.keyboard.press("Backspace");
  await expect(bubble(a).getByText("text was deleted")).toBeVisible();
  await expect(docEditor(a).locator("[data-thread]")).toHaveCount(0);
});

test("a comment on code stays on its line while bob adds lines above it", async ({ browser }) => {
  const url = await newFile("code", "main.py", "python");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await codeEditor(a).click();
  await a.keyboard.type("a = 1\nb = 2\nc = 3");
  await expect(codeEditor(b)).toContainText("c = 3");
  await a.keyboard.press("ArrowUp");
  await a.keyboard.press("Home");
  await a.keyboard.press("Shift+End");
  await a.getByRole("button", { name: "Comment", exact: true }).click();
  await a.getByPlaceholder("Write a comment…").fill("About b");
  await a.keyboard.press("Enter");
  await expect(codeEditor(a).locator("[data-thread]")).toHaveText("b = 2");
  await expect(codeEditor(b).locator("[data-thread]")).toHaveText("b = 2");
  await codeEditor(b).click();
  await b.keyboard.press("ControlOrMeta+Home");
  await b.keyboard.type("x = 0\ny = 0\n");
  await expect(codeEditor(a)).toContainText("y = 0");
  await expect(codeEditor(a).locator("[data-thread]")).toHaveText("b = 2");
  await expect(codeEditor(b).locator("[data-thread]")).toHaveText("b = 2");
  await expect(bubble(a).getByText("text was deleted")).toBeHidden();
});

test("author edits own message (shows '(edited)'); editor has no Edit on others'; owner deletes bob's message", async ({ browser }) => {
  const { a, others: [b] } = await docWithText(browser, "C7", "Edit me.");
  await commentOnParagraph(a, "Original");
  await expect(bubble(b).getByText("Original")).toBeVisible();
  // Bob has no menu on alice's message.
  await expect(b.getByRole("button", { name: "Message options" })).toHaveCount(0);
  await b.getByPlaceholder("Reply…").fill("Bob says hi");
  await b.keyboard.press("Enter");
  await expect(bubble(a).getByText("Bob says hi")).toBeVisible();
  // Alice edits her own message.
  await a.getByRole("button", { name: "Message options" }).first().click();
  await a.getByRole("button", { name: "Edit message" }).click();
  await a.getByRole("textbox", { name: "Edit message" }).fill("Changed");
  await a.keyboard.press("Enter");
  await expect(bubble(a).getByText("Changed")).toBeVisible();
  await expect(bubble(a).getByText("(edited)")).toBeVisible();
  await expect(bubble(b).getByText("Changed")).toBeVisible();
  await expect(bubble(b).getByText("(edited)")).toBeVisible();
  // Bob can only manage his own reply, and has no Edit on alice's.
  await expect(b.getByRole("button", { name: "Message options" })).toHaveCount(1);
  // The owner may delete bob's message but not edit it.
  await bubble(a).locator("> div").filter({ hasText: "Bob says hi" }).getByRole("button", { name: "Message options" }).click();
  await expect(a.getByRole("button", { name: "Edit message" })).toHaveCount(0);
  await a.getByRole("button", { name: "Delete message" }).click();
  await expect(bubble(a).getByText("Bob says hi")).toHaveCount(0);
  await expect(bubble(b).getByText("Bob says hi")).toHaveCount(0);
  await expect(bubble(b).getByText("Changed")).toBeVisible();
});

test("a comment made while the sync server is down reaches bob once it is back", async ({ browser }) => {
  const { a, others: [b] } = await docWithText(browser, "C8", "Offline note.");
  await stopSync();
  await expect(a.getByTestId("connection-banner")).toContainText("Connecting", { timeout: 30_000 });
  await commentOnParagraph(a, "Written offline");
  await startSync();
  await expect(bubble(b).getByText("Written offline")).toBeVisible({ timeout: 30_000 });
  await expect(docEditor(b).locator("[data-thread]").first()).toContainText("Offline note.");
});

test("resolving and deleting the same thread at once settles without an error", async ({ browser }) => {
  const { a, others: [b] } = await docWithText(browser, "C9", "Race me.");
  await commentOnParagraph(a, "Racing words");
  await expect(bubble(b).getByText("Racing words")).toBeVisible();
  await a.getByRole("button", { name: "Message options" }).click();
  await a.getByRole("button", { name: "Delete message" }).click();
  const confirm = a.getByRole("alert").filter({ hasText: "Delete this thread and its replies?" });
  await expect(confirm).toBeVisible();
  await Promise.all([
    confirm.getByRole("button", { name: "Delete", exact: true }).click(),
    // If alice's delete lands first, the button is gone: either order is fine.
    b.getByRole("button", { name: "Resolve" }).click({ timeout: 2000 }).catch(() => {}),
  ]);
  for (const p of [a, b]) {
    await expect(bubble(p)).toHaveCount(0);
    await expect(panel(p).getByRole("button", { name: /resolved/ })).toBeHidden();
    await expect(panel(p).getByRole("alert")).toHaveCount(0);
  }
  await expect(docEditor(a).locator("[data-thread]")).toHaveCount(0);
});
