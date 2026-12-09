import { expect, it } from "vitest";
import { validateName } from "../src";

it("trims surrounding spaces", () => {
  expect(validateName("  Report  ")).toBe("Report");
});

it("rejects empty and whitespace-only names", () => {
  expect(() => validateName("")).toThrow("Name can't be empty");
  expect(() => validateName("   ")).toThrow("Name can't be empty");
});

it("allows 100 characters but not 101", () => {
  expect(validateName("x".repeat(100))).toHaveLength(100);
  expect(() => validateName("x".repeat(101))).toThrow("Name must be 100 characters or fewer");
});

it("counts an emoji as one character, like the database does", () => {
  expect(validateName("🎉".repeat(100))).toBe("🎉".repeat(100));
  expect(() => validateName("🎉".repeat(101))).toThrow("Name must be 100 characters or fewer");
});
