import { MAX_NAME_LENGTH } from "./names";

/** One piece of a document, as the editor (ProseMirror) describes it in JSON. */
export type DocNode = { type: string; text?: string; attrs?: Record<string, unknown>; content?: DocNode[]; marks?: unknown[] };

/** A saved version as the list shows it; its text is fetched only when needed. */
export type VersionRow = {
  id: string; name: string; created_by: string | null; author_name: string; is_automatic: boolean; created_at: string;
};

/** The name of the safety copy saved just before `name` is restored. Fits the database's 120 characters. */
export function automaticName(name: string): string {
  const chars = [...name];
  const short = chars.length <= MAX_NAME_LENGTH ? name : chars.slice(0, MAX_NAME_LENGTH - 1).join("") + "…";
  return `Before restoring "${short}"`;
}

/** A document as plain text, one line per paragraph, in a Markdown-like form. Formatting is left out. */
export function docToPlainText(doc: DocNode): string {
  return blockLines(doc).join("\n");
}

function blockLines(node: DocNode): string[] {
  const children = node.content ?? [];
  switch (node.type) {
    case "paragraph":
      return inlineText(node).split("\n");
    case "heading":
      return inlineText(node).split("\n").map((line) => `${"#".repeat(Number(node.attrs?.level ?? 1))} ${line}`);
    case "codeBlock":
      return ["```" + (node.attrs?.language ?? ""), ...inlineText(node).split("\n"), "```"];
    case "bulletList":
      return children.flatMap((item) => listItem("- ", item));
    case "orderedList":
      return children.flatMap((item, i) => listItem(`${Number(node.attrs?.start ?? 1) + i}. `, item));
    case "blockquote":
      return children.flatMap(blockLines).map((line) => `> ${line}`);
    case "horizontalRule":
      return ["---"];
    case "image":
      return [inlineText(node)];
    default:
      return children.flatMap(blockLines);
  }
}

/** The item's first line after its marker, the rest lined up under it. */
function listItem(marker: string, item: DocNode): string[] {
  return blockLines(item).map((line, i) => (i === 0 ? marker : " ".repeat(marker.length)) + line);
}

function inlineText(node: DocNode): string {
  if (node.type === "hardBreak") return "\n";
  if (node.type === "image") return node.attrs?.alt ? `[image: ${node.attrs.alt}]` : "[image]";
  return node.text ?? (node.content ?? []).map(inlineText).join("");
}
