import { describe, expect, it } from "vitest";
import { can } from "../src";

// The permission table from the design (§2, goal 4), row by row.
describe("can", () => {
  it("viewers read and comment only", () => {
    expect(can("viewer", "read")).toBe(true);
    expect(can("viewer", "comment")).toBe(true);
    expect(can("viewer", "edit")).toBe(false);
    expect(can("viewer", "manageFiles")).toBe(false);
    expect(can("viewer", "manageMembers")).toBe(false);
  });

  it("editors edit and manage files, not members", () => {
    expect(can("editor", "edit")).toBe(true);
    expect(can("editor", "manageFiles")).toBe(true);
    expect(can("editor", "manageMembers")).toBe(false);
  });

  it("owners can do everything", () => {
    for (const action of ["read", "comment", "edit", "manageFiles", "manageMembers"] as const) {
      expect(can("owner", action)).toBe(true);
    }
  });
});
