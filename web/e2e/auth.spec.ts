import { expect, test } from "@playwright/test";
import { createTestUser, deleteTestUsers, signInAs, type TestUser } from "./helpers";

let user: TestUser;
test.beforeAll(async () => {
  user = await createTestUser("e2e");
});
test.afterAll(() => deleteTestUsers(user));

test("signed-out visitor is sent to sign-in", async ({ page }) => {
  await page.goto("/workspaces");
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fworkspaces$/);
});

test("OAuth buttons are present", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with GitHub" })).toBeVisible();
});

test("the privacy and terms pages open without signing in", async ({ page }) => {
  await page.goto("/sign-in");
  for (const [link, heading] of [["Privacy", "Privacy"], ["Terms", "Terms of use"]] as const) {
    await page.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await page.getByRole("link", { name: "Groupy home" }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  }
});

test("password sign-in lands on workspaces and shows the name", async ({ page }) => {
  await signInAs(page, user);
  await expect(page.getByRole("heading", { name: "Your workspaces" })).toBeVisible();
  await expect(page.getByText("Test e2e")).toBeVisible();
});

test("wrong password shows an error", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in with email" }).click();
  // Next.js has its own hidden role="alert" announcer, so match our message by text.
  await expect(page.getByText("Invalid login credentials")).toBeVisible();
});

test("sign out returns to sign-in", async ({ page }) => {
  await signInAs(page, user);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/workspaces");
  await expect(page).toHaveURL(/\/sign-in/);
});
