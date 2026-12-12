import * as Y from "yjs";
import { diffArrays } from "diff";
import { getSchema } from "@tiptap/react";
import { Node } from "@tiptap/pm/model";
import { updateYFragment, yDocToProsemirrorJSON, ySyncPluginKey } from "@tiptap/y-tiptap";
import { changedSpans, docToPlainText, type DocNode } from "@groupy/shared";
import { docExtensions } from "@/components/editors/doc-extensions";

export type FileKind = "doc" | "code";
/** A file's text at one moment. `content` is a document's structure; code has none, its text is everything. */
export type Snapshot = { content: DocNode | null; plain_text: string };

/** Reads the live file without changing it. */
export function takeSnapshot(doc: Y.Doc, kind: FileKind): Snapshot {
  if (kind === "code") return { content: null, plain_text: doc.getText("code").toString() };
  const content = yDocToProsemirrorJSON(doc, "content") as DocNode;
  // A page nobody has typed in has no blocks yet, but a valid document needs at least one.
  if (!content.content?.length) content.content = [{ type: "paragraph" }];
  return { content, plain_text: docToPlainText(content) };
}

/**
 * Puts a snapshot back into the live file in one step, changing only what differs,
 * so comments on unchanged text stay attached. Throws before touching the file if the snapshot is damaged.
 */
export function applySnapshot(doc: Y.Doc, kind: FileKind, snapshot: Snapshot): void {
  if (kind === "code") {
    const text = doc.getText("code");
    const spans = changedSpans(text.toString(), snapshot.plain_text);
    doc.transact(() => {
      for (const { index, remove, insert } of spans.reverse()) {
        text.delete(index, remove);
        text.insert(index, insert);
      }
    });
    return;
  }
  const schema = getSchema(docExtensions);
  const node = Node.fromJSON(schema, snapshot.content);
  checkStructure(node);
  const fragment = doc.getXmlFragment("content");
  const mapping: Mapping = new Map();
  matchUnchanged(mapping, fragment, Node.fromJSON(schema, yDocToProsemirrorJSON(doc, "content")), node);
  // Marked as the editor's own change, so the person who restored can undo it.
  doc.transact(() => updateYFragment(doc, fragment, node, { mapping, isOMark: new Map() }), ySyncPluginKey);
}

/** Like node.check(), but allows marks the editor never combines: two people formatting one word at once can do that. */
function checkStructure(node: Node): void {
  if (!node.type.validContent(node.content)) throw new RangeError(`Invalid content in ${node.type.name}`);
  node.forEach(checkStructure);
}

type Mapping = Parameters<typeof updateYFragment>[3]["mapping"];

/**
 * Tells updateYFragment which live blocks are already as they should be. On its own it only recognises those at the
 * very start and end, and would rewrite the blocks in between one into another, moving comments to the wrong text.
 * `before` is `live` as the editor sees it.
 */
function matchUnchanged(mapping: Mapping, live: Y.XmlFragment, before: Node, after: Node): void {
  const blocks = live.toArray();
  // Inside a paragraph there is text, which updateYFragment compares well by itself.
  if (before.isTextblock || !blocks.every((block) => block instanceof Y.XmlElement)) return;
  const changes = diffArrays([...before.children], [...after.children], { comparator: (a, b) => a.eq(b), timeout: 1000 }) ?? [];
  let [i, j] = [0, 0]; // where we are in `before` and in `after`
  changes.forEach((change, n) => {
    if (change.added) {
      j += change.count;
      return;
    }
    const next = changes[n + 1];
    const pairs = change.removed ? (next?.added ? Math.min(change.count, next.count) : 0) : change.count;
    for (let k = 0; k < pairs; k++) {
      const [block, old, wanted] = [blocks[i + k]!, before.child(i + k), after.child(j + k)];
      if (!change.removed) mapping.set(block, wanted);
      else if (old.type === wanted.type) matchUnchanged(mapping, block, old, wanted); // a list that changed inside
    }
    i += change.count;
    if (!change.removed) j += change.count;
  });
}
