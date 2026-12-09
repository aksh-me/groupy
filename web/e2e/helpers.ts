import { expect, type Page } from "@playwright/test";
import type { TestUser } from "../../tests/helpers/users";

export { createTestUser, deleteTestUsers, type TestUser } from "../../tests/helpers/users";

/** Signs in through the email form (only shown in dev/test). */
export async function signInAs(page: Page, user: TestUser, path = "/workspaces"): Promise<void> {
  await page.goto(`/sign-in?next=${encodeURIComponent(path)}`);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(user.password);
  await page.getByRole("button", { name: "Sign in with email" }).click();
  await expect(page).not.toHaveURL(/\/sign-in/);
}
