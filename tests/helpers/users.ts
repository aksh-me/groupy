import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const options = { auth: { persistSession: false, autoRefreshToken: false } };

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing: put it in .env.test`);
  return value;
}

/** Service-role client: bypasses every security rule. Tests use it only to set up and inspect. */
export function adminClient(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), options);
}

export type TestUser = { id: string; email: string; password: string; client: SupabaseClient };

/** A fresh, confirmed user with a signed-in client that is subject to the security rules. */
export async function createTestUser(label: string): Promise<TestUser> {
  const email = `groupy-test-${label}-${randomUUID().slice(0, 8)}@example.com`;
  const password = randomUUID();
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `Test ${label}` },
  });
  if (error) throw error;

  const client = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), options);
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, email, password, client };
}

/** Removes the users and every workspace they created. */
export async function deleteTestUsers(...users: (TestUser | undefined)[]): Promise<void> {
  const admin = adminClient();
  const ids = users.filter((u): u is TestUser => !!u).map((u) => u.id);
  if (ids.length === 0) return;
  await admin.from("workspaces").delete().in("created_by", ids);
  for (const id of ids) await admin.auth.admin.deleteUser(id);
}

export async function deleteTestUser(id: string): Promise<void> {
  await adminClient().auth.admin.deleteUser(id);
}

/** Creates a workspace as `owner` and adds the other users with the given roles (set up with the service role). */
export async function workspaceWith(
  owner: TestUser,
  members: { user: TestUser; role: "editor" | "viewer" }[] = [],
): Promise<string> {
  const { data, error } = await owner.client.from("workspaces").insert({ name: "Test workspace" }).select("id").single();
  if (error) throw error;
  if (members.length > 0) {
    const rows = members.map((m) => ({ workspace_id: data.id, user_id: m.user.id, role: m.role }));
    const added = await adminClient().from("memberships").insert(rows);
    if (added.error) throw added.error;
  }
  return data.id as string;
}
