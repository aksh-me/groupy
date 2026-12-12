// Restoring a version, checked directly on Yjs documents: no browser or server, so it can try many documents.
import { expect, test } from "@playwright/test";
import * as Y from "yjs";
import type { DocNode } from "@groupy/shared";
import { applySnapshot, takeSnapshot } from "../src/lib/collab/snapshot";

const p = (text: string): DocNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const page = (...content: DocNode[]) => ({ content: { type: "doc", content }, plain_text: "" });
const list = (...items: string[]): DocNode => ({ type: "bulletList", content: items.map((text) => ({ type: "listItem", content: [p(text)] })) });

/** Finds the text block holding `text`, and remembers its first and last character the way a comment does. */
function commentOn(doc: Y.Doc, text: string) {
  let found: Y.XmlText | undefined;
  const look = (parent: Y.XmlFragment) => {
    for (const child of parent.toArray()) {
      if (child instanceof Y.XmlText) found = child.toString() === text ? child : found;
      else look(child as Y.XmlElement);
    }
  };
  look(doc.getXmlFragment("content"));
  const [start, end] = [0, text.length].map((i) => Y.createRelativePositionFromTypeIndex(found!, i, i ? -1 : 0));
  return () => {
    const [from, to] = [start!, end!].map((at) => Y.createAbsolutePositionFromRelativePosition(at, doc));
    if (!from || !to || from.type !== to.type) return null;
    return from.type.toString().slice(from.index, to.index);
  };
}

test("a comment stays on its paragraph when paragraphs around it were added and edited", () => {
  for (let i = 0; i < 300; i++) {
    const words = () => Array.from({ length: 5 }, () => Math.random().toString(36).slice(2, 7)).join(" ");
    const old = Array.from({ length: 8 }, () => p(words()));
    const doc = new Y.Doc();
    applySnapshot(doc, "doc", page(...old));
    const at = 1 + Math.floor(Math.random() * 6);
    const text = old[at]!.content![0]!.text!;
    const comment = commentOn(doc, text);
    const saved = takeSnapshot(doc, "doc");
    applySnapshot(doc, "doc", page(p(words()), ...old.slice(1, at), p(words()), ...old.slice(at, 7), p(words())));
    expect(comment()).toBe(text);
    applySnapshot(doc, "doc", saved);
    expect(takeSnapshot(doc, "doc")).toEqual(saved);
    expect(comment()).toBe(text);
  }
});

test("a comment stays on its list item when items around it changed", () => {
  const doc = new Y.Doc();
  applySnapshot(doc, "doc", page(p("Title"), list("one", "two", "keep me", "last"), p("End")));
  const comment = commentOn(doc, "keep me");
  const saved = takeSnapshot(doc, "doc");
  applySnapshot(doc, "doc", page(p("Other title"), list("one", "new item", "two", "keep me", "changed"), p("Other end")));
  applySnapshot(doc, "doc", saved);
  expect(takeSnapshot(doc, "doc")).toEqual(saved);
  expect(comment()).toBe("keep me");
});

test("a comment on code stays when lines above and below it changed", () => {
  const doc = new Y.Doc();
  const code = doc.getText("code");
  code.insert(0, "import os\nx = 1\ny = 2\nprint(x)\n");
  const saved = takeSnapshot(doc, "code");
  const at = code.toString().indexOf("y = 2");
  const start = Y.createRelativePositionFromTypeIndex(code, at);
  const end = Y.createRelativePositionFromTypeIndex(code, at + 5, -1);
  applySnapshot(doc, "code", { content: null, plain_text: "import sys\nimport re\nx = 1\ny = 2\nprint(x, y)" });
  applySnapshot(doc, "code", saved);
  expect(code.toString()).toBe(saved.plain_text);
  const index = (position: Y.RelativePosition) => Y.createAbsolutePositionFromRelativePosition(position, doc)!.index;
  expect(code.toString().slice(index(start), index(end))).toBe("y = 2");
});

test("a version restores even if two people gave a word formatting the editor never combines", () => {
  // One person bolds a word while another makes it inline code: Yjs keeps both.
  const doc = new Y.Doc();
  const paragraph = new Y.XmlElement("paragraph");
  const text = new Y.XmlText();
  paragraph.insert(0, [text]);
  doc.getXmlFragment("content").insert(0, [paragraph]);
  text.insert(0, "both", { bold: {}, code: {} });
  const saved = takeSnapshot(doc, "doc");
  applySnapshot(doc, "doc", page(p("something else")));
  applySnapshot(doc, "doc", saved);
  expect(takeSnapshot(doc, "doc").plain_text).toBe("both");
});

test("a damaged version is refused before anything changes", () => {
  const doc = new Y.Doc();
  applySnapshot(doc, "doc", page(p("safe")));
  for (const broken of [{ type: "nonsense" }, { type: "bulletList", content: [p("not an item")] }, { type: "bulletList" }]) {
    expect(() => applySnapshot(doc, "doc", page(p("x"), broken))).toThrow();
  }
  expect(takeSnapshot(doc, "doc").plain_text).toBe("safe");
});
