import { afterAll, beforeAll, expect, it } from "vitest";
import { adminClient, createTestUser, deleteTestUsers, workspaceWith, type TestUser } from "../helpers/users";

let owner: TestUser, editor: TestUser, outsider: TestUser;
let ws: string;

beforeAll(async () => {
  [owner, editor, outsider] = await Promise.all([createTestUser("owner"), createTestUser("editor"), createTestUser("outsider")]);
  ws = await workspaceWith(owner, [{ user: editor, role: "editor" }]);
});
afterAll(() => deleteTestUsers(owner, editor, outsider));

it("creator becomes owner", async () => {
  const { data } = await owner.client.from("memberships").select("role").eq("workspace_id", ws).eq("user_id", owner.id).single();
  expect(data?.role).toBe("owner");
});

it("a profile is created for every new user", async () => {
  const { data } = await owner.client.from("profiles").select("display_name").eq("id", owner.id).single();
  expect(data?.display_name).toBe("Test owner");
});

it("outsider sees nothing", async () => {
  for (const table of ["workspaces", "memberships", "files", "invites"]) {
    const column = table === "workspaces" ? "id" : "workspace_id";
    const { data, error } = await outsider.client.from(table).select("*").eq(column, ws);
    expect(error).toBeNull();
    expect(data, table).toEqual([]);
  }
});

it("outsider can't see members' profiles", async () => {
  const { data } = await outsider.client.from("profiles").select("id").eq("id", owner.id);
  expect(data).toEqual([]);
});

it("members see each other's profiles", async () => {
  const { data } = await editor.client.from("profiles").select("display_name").eq("id", owner.id).single();
  expect(data?.display_name).toBe("Test owner");
});

it("rejects blank and 101-character names", async () => {
  for (const name of ["   ", "", "x".repeat(101)]) {
    const { error } = await owner.client.from("workspaces").insert({ name });
    expect(error, JSON.stringify(name)).not.toBeNull();
  }
});

it("can't create a workspace on someone else's behalf", async () => {
  const { error } = await outsider.client.from("workspaces").insert({ name: "Sneaky", created_by: owner.id });
  expect(error).not.toBeNull();
});

it("only the owner can rename or delete", async () => {
  const renamed = await editor.client.from("workspaces").update({ name: "Hacked" }).eq("id", ws).select();
  expect(renamed.data).toEqual([]);
  const deleted = await editor.client.from("workspaces").delete().eq("id", ws).select();
  expect(deleted.data).toEqual([]);
  const { data } = await adminClient().from("workspaces").select("name").eq("id", ws).single();
  expect(data?.name).toBe("Test workspace");

  const ownRename = await owner.client.from("workspaces").update({ name: "Renamed" }).eq("id", ws).select();
  expect(ownRename.data).toHaveLength(1);
});
