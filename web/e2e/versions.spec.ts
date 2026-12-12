import { readFileSync } from "node:fs";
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
/** The editor's own text, without the name labels on teammates' cursors. */
const expectText = (editor: Locator, text: string) =>
  expect
    .poll(() =>
      editor.evaluate((el) => {
        const copy = el.cloneNode(true) as HTMLElement;
        copy.querySelectorAll(".collaboration-carets__caret, .cm-ySelectionCaret").forEach((caret) => caret.remove());
        return copy.textContent;
      }),
    )
    .toBe(text);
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

const comparison = (page: Page) => page.getByRole("region", { name: "Comparison" });
const changed = (page: Page, kind: "del" | "add") => comparison(page).locator(`[data-diff="${kind}"]`);
const compare = (page: Page, name: string) => row(page, name).getByRole("button", { name: "Compare" }).click();

test("a version compared with the current text shows red and green lines", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C1"));
  await retype(a, docEditor(a), "We surveyed 100 students");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "We surveyed 120 students");
  await compare(a, "Draft 1");
  await expect(changed(a, "del")).toHaveCount(1);
  await expect(changed(a, "del")).toContainText("We surveyed 100 students");
  await expect(changed(a, "del").locator("mark")).toHaveText(["100"]);
  await expect(changed(a, "add")).toHaveCount(1);
  await expect(changed(a, "add").locator("mark")).toHaveText(["120"]);
  await expect(comparison(a).getByText("+1 added")).toBeVisible();
  await expect(comparison(a).getByText("−1 removed")).toBeVisible();
  await expect(row(a, "Draft 1")).toContainText("comparing");
  await expect(docEditor(a)).toBeHidden();
  await comparison(a).getByRole("button", { name: "Back to editing" }).click();
  await expect(docEditor(a)).toBeVisible();
  await expectText(docEditor(a), "We surveyed 120 students");
  await expect(row(a, "Draft 1")).not.toContainText("comparing");
});

test("the comparison follows live edits", async ({ browser }) => {
  const url = await newFile("doc", "C2");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await retype(a, docEditor(a), "Start");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await compare(a, "Draft 1");
  await expect(comparison(a)).toContainText("The text is the same.");
  await docEditor(b).click();
  await b.keyboard.press("ControlOrMeta+End");
  await b.keyboard.press("Enter");
  await b.keyboard.type("Bob was here");
  await expect(changed(a, "add")).toContainText(["Bob was here"]);
});

test("any version can be compared with any newer one", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C3"));
  await versionsTab(a);
  for (const [name, text] of [["V1", "apples"], ["V2", "bananas"], ["V3", "cherries"]] as const) {
    await retype(a, docEditor(a), text);
    await saveVersion(a, name);
  }
  await compare(a, "V1");
  await expect(changed(a, "add")).toContainText("cherries");
  const other = comparison(a).getByLabel("Compare with");
  await expect(other.locator("option")).toHaveText([/^Current text$/, /^V3/, /^V2/]);
  await other.selectOption((await other.locator("option", { hasText: "V2" }).getAttribute("value"))!);
  await expect(changed(a, "del")).toContainText("apples");
  await expect(changed(a, "add")).toContainText("bananas");
  await expect(comparison(a).locator("[data-diff]").filter({ hasText: "cherries" })).toHaveCount(0);
  await expect(row(a, "V2")).toContainText("comparing");
  // V2 is older than V3, so the right side goes back to the current text.
  await compare(a, "V3");
  await expect(other).toHaveValue("");
  await expect(comparison(a)).toContainText("The text is the same.");
});

test("long unchanged stretches fold and open", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C4"));
  await retype(a, docEditor(a), "");
  for (let i = 1; i <= 6; i++) {
    await a.keyboard.type(`line ${i}`);
    await a.keyboard.press("Enter");
  }
  await a.keyboard.type("old ending");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await docEditor(a).locator("p").last().click({ clickCount: 3 });
  await a.keyboard.type("new ending");
  await compare(a, "Draft 1");
  await expect(changed(a, "add")).toContainText("new ending");
  await expect(comparison(a).getByText("line 3")).toHaveCount(0);
  await comparison(a).getByRole("button", { name: "⋯ 6 unchanged lines (show)" }).click();
  await expect(comparison(a).getByText("line 3")).toBeVisible();
});

test("formatting-only changes say so", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C5"));
  await retype(a, docEditor(a), "Plain words");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await docEditor(a).click();
  await a.keyboard.press("ControlOrMeta+a");
  await a.getByRole("button", { name: "Bold" }).click();
  await expect(docEditor(a).locator("strong")).toHaveText("Plain words");
  await compare(a, "Draft 1");
  await expect(comparison(a)).toContainText("The text is the same. Formatting, links and swapped images aren't compared.");
});

test("code compares too, keeping its indentation", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("code", "main.py", "python"));
  await retype(a, codeEditor(a), "def f():\n    return 1");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await codeEditor(a).click();
  await a.keyboard.press("ControlOrMeta+End");
  await a.keyboard.press("Backspace");
  await a.keyboard.type("2");
  await compare(a, "Draft 1");
  await expect(changed(a, "add")).toHaveCount(1);
  expect(await changed(a, "del").textContent()).toContain("    return 1");
  expect(await changed(a, "add").textContent()).toContain("    return 2");
});

test("on a phone, Compare closes the panel so the comparison shows", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C7"));
  await a.setViewportSize({ width: 390, height: 844 });
  await a.getByRole("button", { name: /^Comments/ }).click();
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await compare(a, "Draft 1");
  await expect(panel(a)).toBeHidden();
  await expect(comparison(a).getByRole("button", { name: "Back to editing" })).toBeInViewport();
});

test("a version that didn't load can be tried again", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C8"));
  await retype(a, docEditor(a), "Old words");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New words");
  let broken = true;
  await a.route(/\/rest\/v1\/versions\?select=content/, (route) =>
    broken ? route.fulfill({ status: 500, json: { message: "boom" } }) : route.continue(),
  );
  await compare(a, "Draft 1");
  await expect(comparison(a).getByRole("alert")).toContainText("Couldn't load this version.");
  broken = false;
  await comparison(a).getByRole("button", { name: "Try again" }).click();
  await expect(changed(a, "del")).toContainText("Old words");
  await expect(comparison(a)).toBeFocused();
});

test("the keyboard follows into the comparison and back to the text", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "C9"));
  await retype(a, docEditor(a), "Some words");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await row(a, "Draft 1").getByRole("button", { name: "Compare" }).press("Enter");
  await expect(comparison(a)).toBeFocused();
  await comparison(a).getByRole("button", { name: "Back to editing" }).press("Enter");
  await expect(docEditor(a)).toBeFocused();
  await a.keyboard.press("ControlOrMeta+End");
  await a.keyboard.type(" more");
  await expectText(docEditor(a), "Some words more");

  // On a phone the panel closes, and its Compare button with it.
  await a.setViewportSize({ width: 390, height: 844 });
  await a.getByRole("button", { name: /^Comments/ }).click();
  await row(a, "Draft 1").getByRole("button", { name: "Compare" }).press("Enter");
  await expect(panel(a)).toBeHidden();
  await expect(comparison(a)).toBeFocused();
});

test("the diff colours stay out of the code highlight palette", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const colours = [...css.matchAll(/--color-diff-[\w-]+:\s*(#[0-9a-f]{6})/gi)].map((m) => m[1]!.toLowerCase());
  expect(colours).toHaveLength(6);
  const editor = readFileSync("src/components/editors/CodeEditor.tsx", "utf8").toLowerCase();
  expect(colours.filter((c) => editor.includes(c))).toEqual([]);
});

const restoreButton = (page: Page, name: string) => row(page, name).getByRole("button", { name: "Restore" });
/** Presses Restore on a version, then Restore again in the question that follows. */
async function restore(page: Page, name: string) {
  await restoreButton(page, name).click();
  await expect(row(page, name)).toContainText("Restore this version? The current text is saved first.");
  await restoreButton(page, name).click();
}

test("restoring brings the old text back for everyone and keeps the current text as a version", async ({ browser }) => {
  const url = await newFile("doc", "R1");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await versionsTab(b);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  await expectText(docEditor(b), "New text");
  await restore(a, "Draft 1");
  const auto = 'Before restoring "Draft 1"';
  for (const page of [a, b]) {
    await expectText(docEditor(page), "Old text");
    await expect(row(page, auto)).toContainText("automatic");
  }
  await expect(panel(a).getByRole("status")).toHaveText("Restored “Draft 1”.");
  // The safety copy really holds the text it replaced.
  await restore(b, auto);
  for (const page of [a, b]) await expectText(docEditor(page), "New text");
});

test("Cancel leaves everything as it is", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R2"));
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  await restoreButton(a, "Draft 1").click();
  await row(a, "Draft 1").getByRole("button", { name: "Cancel" }).click();
  await expect(restoreButton(a, "Draft 1")).toBeVisible();
  await expect(row(a, "Draft 1")).not.toContainText("Restore this version?");
  await expectText(docEditor(a), "New text");
  await expect(panel(a).getByRole("listitem")).toHaveCount(2); // the current text and Draft 1
});

test("a comment on unchanged text survives a restore", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R3"));
  await retype(a, docEditor(a), "");
  await a.keyboard.type("Keep this sentence.");
  await a.keyboard.press("Enter");
  await a.keyboard.type("Old second line");
  await docEditor(a).locator("p").first().click({ clickCount: 3 });
  await a.getByRole("button", { name: "Comment", exact: true }).click();
  await a.getByPlaceholder("Write a comment…").fill("Good line");
  await a.keyboard.press("Enter");
  await expect(docEditor(a).locator("[data-thread]")).toHaveText("Keep this sentence.");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await docEditor(a).locator("p").last().click({ clickCount: 3 });
  await a.keyboard.type("New second line");
  await restore(a, "Draft 1");
  await expect(docEditor(a)).toContainText("Old second line");
  await expect(docEditor(a).locator("[data-thread]")).toHaveText("Keep this sentence.");
  await panel(a).getByRole("tab", { name: "Comments" }).click();
  await expect(panel(a)).toContainText("Good line");
  await expect(panel(a)).not.toContainText("text was deleted");
});

test("a comment stays on its paragraph when the restore changes text above and below it", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R3b"));
  await retype(a, docEditor(a), "");
  for (const line of ["Opening line", "Results were strong overall.", "Old ending"]) {
    await a.keyboard.type(line);
    if (line !== "Old ending") await a.keyboard.press("Enter");
  }
  await docEditor(a).locator("p").nth(1).click({ clickCount: 3 });
  await a.getByRole("button", { name: "Comment", exact: true }).click();
  await a.getByPlaceholder("Write a comment…").fill("Which results?");
  await a.keyboard.press("Enter");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await docEditor(a).locator("p").first().click();
  await a.keyboard.press("End");
  await a.keyboard.press("Enter");
  await a.keyboard.type("We thank everyone.");
  await docEditor(a).locator("p").last().click({ clickCount: 3 });
  await a.keyboard.type("New ending");
  await restore(a, "Draft 1");
  await expect(docEditor(a)).toContainText("Old ending");
  await expect(docEditor(a).locator("[data-thread]")).toHaveText("Results were strong overall.");
});

test("restoring keeps formatting and images", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R4"));
  await retype(a, docEditor(a), "");
  await a.keyboard.type("# Big heading");
  await a.keyboard.press("Enter");
  await a.keyboard.type("Some **bold** words");
  await a.keyboard.press("Enter");
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await a.getByLabel("Insert image").setInputFiles({ name: "tray.png", mimeType: "image/png", buffer: pixel });
  const image = docEditor(a).getByRole("img", { name: "tray.png" });
  await expect(image).toBeVisible();
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "gone");
  await expect(image).toHaveCount(0);
  await restore(a, "Draft 1");
  await expect(docEditor(a).getByRole("heading", { level: 1 })).toHaveText("Big heading");
  await expect(docEditor(a).locator("strong")).toHaveText("bold");
  await expect(image).toBeVisible();
  await expect(docEditor(a)).not.toContainText("gone");
});

test("code restores exactly, emoji included", async ({ browser }) => {
  const url = await newFile("code", "emoji.py", "python");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await retype(a, codeEditor(a), "print('😀')");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, codeEditor(a), "print('😁')");
  await restore(a, "Draft 1");
  for (const page of [a, b]) await expectText(codeEditor(page), "print('😀')");
});

test("an empty version restores to an empty page you can type in", async ({ browser }) => {
  const url = await newFile("doc", "R6");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await versionsTab(a);
  await saveVersion(a, "Blank");
  await retype(a, docEditor(a), "Some text");
  await expectText(docEditor(b), "Some text");
  await restore(a, "Blank");
  for (const page of [a, b]) await expectText(docEditor(page), "");
  await docEditor(a).click();
  await a.keyboard.type("again");
  for (const page of [a, b]) await expectText(docEditor(page), "again");
});

test("if a teammate types while the current text is being saved, nothing is overwritten", async ({ browser }) => {
  const url = await newFile("doc", "R7");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  await expectText(docEditor(b), "New text");
  // Hold the safety copy on its way to the database while Bob types.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await a.route("**/rest/v1/versions*", async (route) => {
    if (route.request().method() === "POST") await held;
    await route.continue();
  });
  const saving = a.waitForRequest((request) => request.method() === "POST" && request.url().includes("/rest/v1/versions"));
  await restore(a, "Draft 1");
  await saving;
  await docEditor(b).click();
  await b.keyboard.press("ControlOrMeta+End");
  await b.keyboard.type(" wait");
  await expectText(docEditor(a), "New text wait");
  release();
  await expect(panel(a).getByRole("alert")).toContainText("nothing was restored");
  for (const page of [a, b]) await expectText(docEditor(page), "New text wait");
  // The copy was saved before the restore stopped, so everyone sees it.
  await versionsTab(b);
  for (const page of [a, b]) await expect(row(page, 'Before restoring "Draft 1"')).toBeVisible();
});

test("if the current text can't be saved, nothing is restored", async ({ browser }) => {
  const url = await newFile("doc", "R8");
  const a = await open(browser, alice, url);
  const b = await open(browser, bob, url);
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  await a.route("**/rest/v1/versions*", (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 500, json: { message: "boom" } }) : route.continue(),
  );
  await restore(a, "Draft 1");
  await expect(panel(a).getByRole("alert")).toHaveText("Couldn't save the current text first, so nothing was restored.");
  await expectText(docEditor(a), "New text");
  // A teammate's change refreshes the list without wiping that answer.
  await versionsTab(b);
  await saveVersion(b, "Bob's version");
  await expect(row(a, "Bob's version")).toBeVisible();
  await expect(panel(a).getByRole("alert")).toHaveText("Couldn't save the current text first, so nothing was restored.");
});

test("a slow version list doesn't hold up a restore", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R8a"));
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  // Once the safety copy is saved, the list never answers: waiting for it would give teammates more time to type.
  let copied = false;
  await a.route("**/rest/v1/versions*", async (route) => {
    if (route.request().method() === "POST") copied = true;
    else if (copied) return;
    await route.continue();
  });
  await restore(a, "Draft 1");
  await expectText(docEditor(a), "Old text");
});

test("the keyboard stays on the version after Cancel and after Restore", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R8c"));
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  await restoreButton(a, "Draft 1").press("Enter");
  await expect(row(a, "Draft 1").getByRole("button", { name: "Cancel" })).toBeFocused();
  await a.keyboard.press("Enter");
  await expect(restoreButton(a, "Draft 1")).toBeFocused();
  await a.keyboard.press("Enter");
  await expect(row(a, "Draft 1").getByRole("button", { name: "Cancel" })).toBeFocused();
  await a.keyboard.press("Shift+Tab");
  await a.keyboard.press("Enter");
  await expectText(docEditor(a), "Old text");
  await expect(row(a, "Draft 1").getByRole("button", { name: "Compare" })).toBeVisible();
  await expect(restoreButton(a, "Draft 1")).toBeFocused();
});

test("a file too big to save says so instead of restoring", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R8b"));
  await retype(a, docEditor(a), "Old text");
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await retype(a, docEditor(a), "New text");
  // The database's own answer to an oversized save (checked for real in tests/rls/versions.test.ts).
  const message = 'new row for relation "versions" violates check constraint "versions_size_check"';
  await a.route("**/rest/v1/versions*", (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 400, json: { message, code: "23514" } }) : route.continue(),
  );
  await restore(a, "Draft 1");
  await expect(panel(a).getByRole("alert")).toHaveText("This file is too big to save as a version. Delete some text first: the limit is 1 MB.");
  await expectText(docEditor(a), "New text");
});

test("Restore is off while disconnected", async ({ browser }) => {
  const a = await open(browser, alice, await newFile("doc", "R9"));
  await versionsTab(a);
  await saveVersion(a, "Draft 1");
  await expect(restoreButton(a, "Draft 1")).toBeEnabled();
  await stopSync();
  await expect(restoreButton(a, "Draft 1")).toBeDisabled();
  await startSync();
  await expect(restoreButton(a, "Draft 1")).toBeEnabled({ timeout: 30_000 });
});
