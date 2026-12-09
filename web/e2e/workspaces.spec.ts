import { expect, test, type Browser, type Page } from "@playwright/test";
import { createTestUser, deleteTestUsers, signInAs, type TestUser } from "./helpers";

let owner: TestUser, member: TestUser;
test.beforeAll(async () => {
  [owner, member] = await Promise.all([createTestUser("owner"), createTestUser("member")]);
});
test.afterAll(() => deleteTestUsers(owner, member));

/** A separate browser (own cookies) signed in as `user`: two of these are two different people. */
async function personAs(browser: Browser, user: TestUser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await signInAs(page, user);
  return page;
}

async function createWorkspace(page: Page, name = `WS ${Math.random().toString(36).slice(2, 8)}`) {
  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill(name);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/w\/[0-9a-f-]{36}$/);
  return { name, url: page.url() };
}

async function createInvite(page: Page, workspaceUrl: string, role: "Editor" | "Viewer"): Promise<string> {
  await page.goto(`${workspaceUrl}/members`);
  await page.getByLabel("Role for new invite").selectOption({ label: role });
  await page.getByRole("button", { name: "Create invite link" }).click();
  const link = page.getByTestId("invite-link").first();
  await expect(link).toContainText("/invite/");
  return (await link.textContent())!.trim();
}

test("create a workspace; the creator is its owner", async ({ browser }) => {
  const page = await personAs(browser, owner);
  const { name } = await createWorkspace(page);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByTestId("role-badge")).toHaveText("Owner");
  await page.goto("/workspaces");
  await expect(page.getByRole("link", { name })).toBeVisible();
});

test("a blank workspace name shows an error", async ({ browser }) => {
  const page = await personAs(browser, owner);
  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill("   ");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByText("Name can't be empty")).toBeVisible();
});

test("a 300-character workspace name shows the length message instead of being cut short", async ({ browser }) => {
  const page = await personAs(browser, owner);
  await page.goto("/workspaces");
  await page.getByLabel("Workspace name").fill("a".repeat(300));
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByText("Name must be 100 characters or fewer")).toBeVisible();
});

test("a viewer invite lets a second person join as viewer", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Viewer");

  const memberPage = await personAs(browser, member);
  await memberPage.goto(link);
  await expect(memberPage).toHaveURL(ws.url);
  await expect(memberPage.getByTestId("role-badge")).toHaveText("Viewer");
});

test("a signed-out invitee signs in and lands in the workspace", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Editor");

  const page = await (await browser.newContext()).newPage();
  await page.goto(link);
  await expect(page).toHaveURL(/\/sign-in\?next=%2Finvite%2F/);
  await page.getByLabel("Email").fill(member.email);
  await page.getByLabel("Password").fill(member.password);
  await page.getByRole("button", { name: "Sign in with email" }).click();
  await expect(page).toHaveURL(ws.url);
  await expect(page.getByTestId("role-badge")).toHaveText("Editor");
});

test("a revoked invite says so", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Viewer");
  await ownerPage.getByRole("button", { name: "Revoke" }).first().click();
  await expect(ownerPage.getByTestId("invite-link")).toHaveCount(0);

  const memberPage = await personAs(browser, member);
  await memberPage.goto(link);
  await expect(memberPage.getByText("Invite was revoked")).toBeVisible();
});

test("the owner changes a viewer to editor", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Viewer");
  const memberPage = await personAs(browser, member);
  await memberPage.goto(link);

  await ownerPage.goto(`${ws.url}/members`);
  await ownerPage.getByLabel("Role for Test member", { exact: true }).selectOption({ label: "Editor" });
  await ownerPage.getByRole("button", { name: "Save role for Test member" }).click();
  await expect(ownerPage.getByLabel("Role for Test member", { exact: true })).toHaveValue("editor");

  await memberPage.goto(ws.url);
  await expect(memberPage.getByTestId("role-badge")).toHaveText("Editor");
});

test("non-owners see the member list but no owner controls", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Editor");
  const memberPage = await personAs(browser, member);
  await memberPage.goto(link);

  await memberPage.goto(`${ws.url}/members`);
  await expect(memberPage.getByText("Test owner")).toBeVisible();
  await expect(memberPage.getByRole("button", { name: "Create invite link" })).toHaveCount(0);
  await expect(memberPage.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
  await expect(memberPage.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
});

test("a member leaves and the workspace disappears from their list", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Viewer");
  const memberPage = await personAs(browser, member);
  await memberPage.goto(link);

  await memberPage.goto(`${ws.url}/members`);
  await memberPage.getByRole("button", { name: "Leave workspace" }).click();
  await expect(memberPage).toHaveURL(/\/workspaces$/);
  await expect(memberPage.getByRole("link", { name: ws.name })).toHaveCount(0);
});

test("the owner removes a member", async ({ browser }) => {
  const ownerPage = await personAs(browser, owner);
  const ws = await createWorkspace(ownerPage);
  const link = await createInvite(ownerPage, ws.url, "Viewer");
  const memberPage = await personAs(browser, member);
  await memberPage.goto(link);

  await ownerPage.goto(`${ws.url}/members`);
  await ownerPage.getByRole("button", { name: "Remove Test member" }).click();
  await expect(ownerPage.getByText("Test member")).toHaveCount(0);
  await memberPage.goto(ws.url);
  await expect(memberPage.getByText("This workspace doesn't exist, or you're not a member.")).toBeVisible();
});

test("deleting a workspace requires typing its name", async ({ browser }) => {
  const page = await personAs(browser, owner);
  const ws = await createWorkspace(page);
  await page.goto(`${ws.url}/members`);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  const confirm = page.getByRole("button", { name: "Delete forever" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel("Type the workspace name to confirm").fill(ws.name);
  await confirm.click();
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole("link", { name: ws.name })).toHaveCount(0);
});
