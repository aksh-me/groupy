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
