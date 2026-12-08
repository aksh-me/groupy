export type Role = "owner" | "editor" | "viewer";
export type Action = "read" | "comment" | "edit" | "manageFiles" | "manageMembers";

// The design's permission table. The database rules (SQL) and the sync server enforce the same table;
// this copy lets the website hide buttons people can't use.
const ALLOWED: Record<Role, readonly Action[]> = {
  owner: ["read", "comment", "edit", "manageFiles", "manageMembers"],
  editor: ["read", "comment", "edit", "manageFiles"],
  viewer: ["read", "comment"],
};

export function can(role: Role, action: Action): boolean {
  return ALLOWED[role].includes(action);
}
