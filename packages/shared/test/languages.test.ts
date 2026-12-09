import { expect, it } from "vitest";
import { languageFromFilename } from "../src";

it.each([
  ["main.PY", "python"],
  ["app.js", "javascript"],
  ["tool.mjs", "javascript"],
  ["app.tsx", "typescript"],
  ["Main.java", "java"],
  ["lib.h", "c"],
  ["x.hpp", "cpp"],
  ["index.htm", "html"],
  ["style.css", "css"],
  ["schema.sql", "sql"],
  ["README.md", "markdown"],
  ["Makefile", "plain"],
  ["notes.txt", "plain"],
  [".env", "plain"],
])("%s → %s", (name, language) => {
  expect(languageFromFilename(name)).toBe(language);
});

it("every language has a display label", async () => {
  const { LANGUAGE_LABEL } = await import("../src");
  expect(LANGUAGE_LABEL.cpp).toBe("C++");
  expect(Object.keys(LANGUAGE_LABEL)).toHaveLength(11);
});
