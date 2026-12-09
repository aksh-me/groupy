import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser;
let ws: string;

beforeAll(async () => {
  owner = await createTestUser("names");
  ws = await workspaceWith(owner);
});
afterAll(() => deleteTestUsers(owner));

const newWorkspace = (name: string) => owner.client.from("workspaces").insert({ name });
const newFile = (name: string, language: string | null = null) =>
  owner.client.from("files").insert({ workspace_id: ws, kind: "code", name, language });

it("the database refuses names that are only tabs, newlines or other blank characters", async () => {
  for (const name of ["\t", "\n", " \r\n ", " "]) {
    expect((await newWorkspace(name)).error, JSON.stringify(name)).not.toBeNull();
    expect((await newFile(name)).error, JSON.stringify(name)).not.toBeNull();
  }
});

it("the database refuses names with spaces around them (the app trims them first)", async () => {
  expect((await newWorkspace(" Group ")).error).not.toBeNull();
  expect((await newFile("x".repeat(100) + " ".repeat(200))).error).not.toBeNull();
});

it("the database counts characters, not bytes: 100 emoji are fine, 101 are not", async () => {
  expect((await newWorkspace("🎉".repeat(100))).error).toBeNull();
  expect((await newWorkspace("🎉".repeat(101))).error).not.toBeNull();
});

it("the database only accepts languages the app knows", async () => {
  expect((await newFile("a.py", "python")).error).toBeNull();
  expect((await newFile("notes", null)).error).toBeNull();
  expect((await newFile("x.cob", "cobol")).error).not.toBeNull();
});
