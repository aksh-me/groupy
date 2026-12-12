import type * as Y from "yjs";
import { getSchema } from "@tiptap/react";
import { Node } from "@tiptap/pm/model";
import { prosemirrorToYXmlFragment, yDocToProsemirrorJSON, ySyncPluginKey } from "@tiptap/y-tiptap";
import { changedSpan, docToPlainText, type DocNode } from "@groupy/shared";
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
    const { index, remove, insert } = changedSpan(text.toString(), snapshot.plain_text);
    doc.transact(() => {
      text.delete(index, remove);
      text.insert(index, insert);
    });
    return;
  }
  const node = Node.fromJSON(getSchema(docExtensions), snapshot.content);
  node.check();
  // Marked as the editor's own change, so the person who restored can undo it.
  doc.transact(() => prosemirrorToYXmlFragment(node, doc.getXmlFragment("content")), ySyncPluginKey);
}
