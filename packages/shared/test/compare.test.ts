import { expect, it } from "vitest";
import { changedSpan, changedSpans, compareTexts } from "../src";

const rows = (a: string, b: string) => compareTexts(a, b).blocks.flatMap((block) => block.rows);
const marked = (a: string, b: string) => rows(a, b).map((r) => [r.kind, r.parts.filter((p) => p.changed).map((p) => p.text)]);
const counts = (a: string, b: string) => {
  const { added, removed } = compareTexts(a, b);
  return { added, removed };
};
const plain = (a: string, b: string) => rows(a, b).map((r) => [r.kind, r.parts.map((p) => p.text).join("")]);

it("marks only the words that changed", () => {
  const [a, b] = ["We surveyed 100 students", "We surveyed 120 students"];
  expect(marked(a, b)).toEqual([["del", ["100"]], ["add", ["120"]]]);
  expect(plain(a, b)).toEqual([["del", a], ["add", b]]);
});

it("marks nothing when the lines have no word in common", () => {
  expect(marked("alpha", "omega")).toEqual([["del", []], ["add", []]]);
  expect(marked("alpha beta", "omega zeta")).toEqual([["del", []], ["add", []]]);
});

it("keeps emoji whole in word marks", () => {
  expect(marked("ok 😀", "ok 😁")).toEqual([["del", ["😀"]], ["add", ["😁"]]]);
});

it("folds unchanged runs longer than 3 lines", () => {
  expect(compareTexts("1\n2\n3\nx", "1\n2\n3\ny").blocks.map((b) => [b.folded, b.rows.length])).toEqual([[false, 3], [false, 2]]);
  expect(compareTexts("1\n2\n3\n4\nx", "1\n2\n3\n4\ny").blocks.map((b) => [b.folded, b.rows.length])).toEqual([[true, 4], [false, 2]]);
});

it("counts changes and numbers lines on both sides", () => {
  expect(counts("a\nb\nc", "a\nx\ny\nc")).toEqual({ added: 2, removed: 1 });
  const all = rows("a\nb\nc", "a\nx\ny\nc");
  expect(all.map((r) => [r.kind, r.oldNo, r.newNo])).toEqual([
    ["same", 1, 1], ["del", 2, undefined], ["add", undefined, 2], ["add", undefined, 3], ["same", 3, 4],
  ]);
});

it("finds nothing in identical texts", () => {
  expect(counts("a\nb", "a\nb")).toEqual({ added: 0, removed: 0 });
});

it("treats empty text as no lines, and a final newline as one empty line", () => {
  expect(counts("", "a")).toEqual({ added: 1, removed: 0 });
  expect(counts("a", "")).toEqual({ added: 0, removed: 1 });
  expect(counts("a", "a\n")).toEqual({ added: 1, removed: 0 });
});

it("gives up gracefully on large texts with nothing in common", () => {
  const big = (prefix: string) => Array.from({ length: 20_000 }, (_, i) => `${prefix}${i}`).join("\n");
  const started = Date.now();
  expect(counts(big("a"), big("b"))).toEqual({ added: 20_000, removed: 20_000 });
  expect(Date.now() - started).toBeLessThan(5_000);
}, 10_000);

const apply = (from: string, to: string) => {
  const { index, remove, insert } = changedSpan(from, to);
  return from.slice(0, index) + insert + from.slice(index + remove);
};

it("finds the one span that turns one text into the other", () => {
  for (const [from, to] of [["abc", "abXc"], ["aaa", "aa"], ["", "x"], ["x", ""], ["same", "same"], ["a1b2c", "a9b8c"]] as const) {
    expect(apply(from, to)).toBe(to);
  }
  expect(changedSpan("abc", "abXc")).toEqual({ index: 2, remove: 0, insert: "X" });
  expect(changedSpan("same", "same")).toMatchObject({ remove: 0, insert: "" });
});

it("never cuts an emoji in half", () => {
  // 😀 and 😁 share their first half; 😀 and 🈀 share their second half.
  expect(changedSpan("a😀b", "a😁b")).toEqual({ index: 1, remove: 2, insert: "😁" });
  expect(changedSpan("😀", "🈀")).toEqual({ index: 0, remove: 2, insert: "🈀" });
});

const applyAll = (from: string, to: string) =>
  changedSpans(from, to).reduceRight((text, { index, remove, insert }) => text.slice(0, index) + insert + text.slice(index + remove), from);

it("changes only the lines that differ, however far apart they are", () => {
  const [from, to] = ["import os\nx = 1\ny = 2\nprint(x)\n", "import sys\nx = 1\ny = 2\nprint(y)"];
  expect(applyAll(from, to)).toBe(to);
  const untouched = from.indexOf("x = 1");
  for (const { index, remove } of changedSpans(from, to)) {
    expect(index + remove <= untouched || index >= untouched + "x = 1\ny = 2\n".length).toBe(true);
  }
  expect(changedSpans("same\n", "same\n")).toEqual([]);
});

it("always arrives at the other text, whatever the two texts are", () => {
  const random = () => Array.from({ length: Math.floor(Math.random() * 8) }, () => ["a", "b", "😀", "😁", "\n", "\n"][Math.floor(Math.random() * 6)]).join("");
  for (let i = 0; i < 5_000; i++) {
    const [from, to] = [random(), random()];
    expect(applyAll(from, to), JSON.stringify([from, to])).toBe(to);
  }
});

it("stops marking words once a comparison gets huge, so the page doesn't freeze", () => {
  const line = (word: string, i: number) => `${word} sentence number ${i} about the same thing`;
  const text = (word: string, n: number) => Array.from({ length: n }, (_, i) => line(word, i)).join("\n");
  expect(marked(text("old", 3), text("new", 3))[0]).toEqual(["del", ["old"]]);
  const huge = marked(text("old", 5_000), text("new", 5_000));
  expect(huge).toHaveLength(10_000);
  expect(huge[0]).toEqual(["del", ["old"]]);
  expect(huge[4_999]).toEqual(["del", []]);
  expect(huge[9_999]).toEqual(["add", []]);
});
