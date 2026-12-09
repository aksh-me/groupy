export type Language =
  | "python" | "javascript" | "typescript" | "java" | "c" | "cpp"
  | "html" | "css" | "sql" | "markdown" | "plain";

const BY_EXTENSION: Record<string, Language> = {
  py: "python",
  js: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript",
  java: "java",
  c: "c", h: "c",
  cpp: "cpp", cc: "cpp", hpp: "cpp",
  html: "html", htm: "html",
  css: "css",
  sql: "sql",
  md: "markdown",
};

export function languageFromFilename(name: string): Language {
  const dot = name.lastIndexOf(".");
  // No dot, or a leading dot only (".env"): there's no extension.
  if (dot <= 0) return "plain";
  return BY_EXTENSION[name.slice(dot + 1).toLowerCase()] ?? "plain";
}

export const LANGUAGE_LABEL: Record<Language, string> = {
  python: "Python", javascript: "JavaScript", typescript: "TypeScript", java: "Java", c: "C", cpp: "C++",
  html: "HTML", css: "CSS", sql: "SQL", markdown: "Markdown", plain: "Plain text",
};
