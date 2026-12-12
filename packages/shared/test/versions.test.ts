import { expect, it } from "vitest";
import { automaticName, docToPlainText, type DocNode } from "../src";

const text = (t: string, ...marks: string[]): DocNode => ({ type: "text", text: t, marks: marks.map((type) => ({ type })) });
const p = (...content: DocNode[]): DocNode => ({ type: "paragraph", content });
const item = (...content: DocNode[]): DocNode => ({ type: "listItem", content });
const node = (type: string, attrs: Record<string, unknown>, ...content: DocNode[]): DocNode => ({ type, attrs, content });
const lines = (...content: DocNode[]) => docToPlainText({ type: "doc", content }).split("\n");

it("names the automatic version after the one being restored", () => {
  expect(automaticName("Draft 1")).toBe('Before restoring "Draft 1"');
});

it("clips a long name so the automatic name fits the database's 120 characters", () => {
  const name = automaticName("😀".repeat(120));
  expect([...name].length).toBeLessThanOrEqual(120);
  expect(name.endsWith('…"')).toBe(true);
});

it("renders headings and paragraphs as lines", () => {
  expect(lines(node("heading", { level: 2 }, text("Method")), p(text("Hi")), { type: "paragraph" }, p(text("Bye")))).toEqual([
    "## Method", "Hi", "", "Bye",
  ]);
});

it("splits a paragraph at a hard break", () => {
  expect(lines(p(text("a"), { type: "hardBreak" }, text("b")))).toEqual(["a", "b"]);
});

it("renders bullet lists, indenting nested ones", () => {
  const nested = node("bulletList", {}, item(p(text("sub"))));
  expect(lines(node("bulletList", {}, item(p(text("one")), nested), item(p(text("two")))))).toEqual(["- one", "  - sub", "- two"]);
});

it("numbers ordered lists from their start", () => {
  expect(lines(node("orderedList", { start: 3 }, item(p(text("x"))), item(p(text("y")))))).toEqual(["3. x", "4. y"]);
  expect(lines(node("orderedList", {}, item(p(text("x")))))).toEqual(["1. x"]);
});

it("fences code blocks with their language", () => {
  expect(lines(node("codeBlock", { language: "python" }, text("a = 1\n  b")))).toEqual(["```python", "a = 1", "  b", "```"]);
  expect(lines(node("codeBlock", { language: null }, text("x")))).toEqual(["```", "x", "```"]);
});

it("renders quotes and rules", () => {
  expect(lines(node("blockquote", {}, p(text("q")), p(text("r"))), { type: "horizontalRule" })).toEqual(["> q", "> r", "---"]);
});

it("shows images by their file name", () => {
  expect(lines(node("image", { src: "/x", alt: "tray.jpg" }), node("image", { src: "/x", alt: null }))).toEqual(["[image: tray.jpg]", "[image]"]);
});

it("leaves formatting out", () => {
  expect(lines(p(text("a ", "bold"), text("link", "link", "italic")))).toEqual(["a link"]);
});

it("still shows the text inside a block it doesn't know", () => {
  expect(lines(node("mystery", {}, p(text("x"))))).toEqual(["x"]);
});

it("renders an empty document as empty text", () => {
  expect(docToPlainText({ type: "doc", content: [] })).toBe("");
  expect(docToPlainText({ type: "doc", content: [{ type: "paragraph" }] })).toBe("");
});
