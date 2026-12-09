import { expect, test, type Browser, type Page } from "@playwright/test";
import { adminClient } from "../../tests/helpers/users";
import { createTestUser, deleteTestUsers, signInAs, type TestUser } from "./helpers";

let editor: TestUser, viewer: TestUser, owner: TestUser;
let wsUrl: string;

async function personAs(browser: Browser, user: TestUser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signInAs(page, user);
  return page;
}

test.beforeAll(async () => {
  [owner, editor, viewer] = await Promise.all(["owner", "editor", "viewer"].map((l) => createTestUser(l)));
  const { data } = await owner.client.from("workspaces").insert({ name: "Files test" }).select("id").single();
  await adminClient().from("memberships").insert([
    { workspace_id: data!.id, user_id: editor.id, role: "editor" },
    { workspace_id: data!.id, user_id: viewer.id, role: "viewer" },
  ]);
  wsUrl = `/w/${data!.id}`;
});
test.afterAll(() => deleteTestUsers(owner, editor, viewer));

async function newFile(page: Page, name: string, kind: "New document" | "New code file") {
  await page.goto(wsUrl);
  await page.getByLabel("File name").fill(name);
  await page.getByRole("button", { name: kind }).click();
}

const row = (page: Page, name: string) => page.getByRole("listitem").filter({ has: page.getByRole("link", { name, exact: true }) });

test("an editor creates a document and a Python file", async ({ browser }) => {
  const page = await personAs(browser, editor);
  await newFile(page, "Report", "New document");
  await expect(row(page, "Report")).toContainText("Document");
  await newFile(page, "main.py", "New code file");
  await expect(row(page, "main.py")).toContainText("Python");
});

test("renaming main.py to app.ts switches the language to TypeScript", async ({ browser }) => {
  const page = await personAs(browser, editor);
  await newFile(page, "rename-me.py", "New code file");
  await page.getByRole("button", { name: "Rename rename-me.py" }).click();
  await page.getByLabel("New name for rename-me.py").fill("app.ts");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(row(page, "app.ts")).toContainText("TypeScript");
  await expect(page.getByRole("link", { name: "rename-me.py" })).toHaveCount(0);
});

test("deleting asks for confirmation first", async ({ browser }) => {
  const page = await personAs(browser, editor);
  await newFile(page, "doomed.md", "New code file");
  await page.getByRole("button", { name: "Delete doomed.md" }).click();
  await expect(page.getByText("Delete doomed.md? This can't be undone.")).toBeVisible();
  await page.getByRole("button", { name: "Delete forever" }).click();
  await expect(page.getByRole("link", { name: "doomed.md" })).toHaveCount(0);
});

test("a viewer sees files but no create, rename or delete controls", async ({ browser }) => {
  const editorPage = await personAs(browser, editor);
  await newFile(editorPage, "shared.sql", "New code file");
  const page = await personAs(browser, viewer);
  await page.goto(wsUrl);
  await expect(row(page, "shared.sql")).toContainText("SQL");
  await expect(page.getByLabel("File name")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(Rename|Delete) / })).toHaveCount(0);
});

test("a blank file name shows an error", async ({ browser }) => {
  const page = await personAs(browser, editor);
  await newFile(page, "   ", "New document");
  await expect(page.getByText("Name can't be empty")).toBeVisible();
});

test("a file opens on its own page", async ({ browser }) => {
  const page = await personAs(browser, editor);
  await newFile(page, "open-me.js", "New code file");
  await page.getByRole("link", { name: "open-me.js" }).click();
  await expect(page).toHaveURL(/\/f\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "open-me.js" })).toBeVisible();
});
