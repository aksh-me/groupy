import { diffArrays, diffWordsWithSpace } from "diff";

type Part = { text: string; changed: boolean };
export type DiffRow = { kind: "same" | "del" | "add"; oldNo?: number; newNo?: number; parts: Part[] };
/** A run of unchanged lines, or of changed ones. Long unchanged runs start folded. */
export type DiffBlock = { folded: boolean; rows: DiffRow[] };

const MAX_UNFOLDED = 3;
// Marking words takes about 2 ms per 1,000 characters. Past this much changed text, lines are only red or green.
const MAX_MARKED = 100_000;

/** Compares two texts line by line, marking the changed words inside changed lines. */
export function compareTexts(older: string, newer: string): { blocks: DiffBlock[]; added: number; removed: number } {
  const [oldLines, newLines] = [toLines(older), toLines(newer)];
  // shortcut: after 1 s the whole text counts as replaced; move this to a worker if people compare huge, unrelated texts.
  const changes = diffArrays(oldLines, newLines, { timeout: 1000 }) ?? [
    { removed: true, added: false, value: oldLines },
    { removed: false, added: true, value: newLines },
  ];

  const blocks: DiffBlock[] = [];
  let [oldNo, newNo, added, removed, marked] = [0, 0, 0, 0, 0];
  changes.forEach((change, i) => {
    if (!change.added && !change.removed) {
      const rows = change.value.map((text): DiffRow => ({ kind: "same", oldNo: ++oldNo, newNo: ++newNo, parts: [{ text, changed: false }] }));
      blocks.push({ folded: rows.length > MAX_UNFOLDED, rows });
      return;
    }
    // jsdiff always lists removed lines before the added lines that replace them.
    if (change.added && changes[i - 1]?.removed) return;
    const next = changes[i + 1];
    const dels = change.removed ? change.value : [];
    const adds = change.added ? change.value : next?.added ? next.value : [];
    const words = dels.map((line, n) => {
      const replacement = adds[n];
      if (replacement === undefined) return null;
      marked += line.length + replacement.length;
      return marked > MAX_MARKED ? null : changedWords(line, replacement);
    });
    blocks.push({
      folded: false,
      rows: [
        ...dels.map((text, n): DiffRow => ({ kind: "del", oldNo: ++oldNo, parts: words[n]?.old ?? [{ text, changed: false }] })),
        ...adds.map((text, n): DiffRow => ({ kind: "add", newNo: ++newNo, parts: words[n]?.new ?? [{ text, changed: false }] })),
      ],
    });
    removed += dels.length;
    added += adds.length;
  });
  return { blocks, added, removed };
}

/** Empty text has no lines at all, not one empty line. */
function toLines(text: string): string[] {
  return text === "" ? [] : text.split("\n");
}

/** Both lines with their changed words marked, or null when they share no word (then the whole line is the change). */
function changedWords(oldLine: string, newLine: string): { old: Part[]; new: Part[] } | null {
  const changes = diffWordsWithSpace(oldLine, newLine, { maxEditLength: 400 });
  if (!changes?.some((c) => !c.added && !c.removed && c.value.trim() !== "")) return null;
  return {
    old: changes.filter((c) => !c.added).map((c) => ({ text: c.value, changed: c.removed })),
    new: changes.filter((c) => !c.removed).map((c) => ({ text: c.value, changed: c.added })),
  };
}

type Span = { index: number; remove: number; insert: string };

/**
 * The spans to replace in `from` to get `to`: one per run of changed lines, so the lines between them are never touched.
 * Positions are all in `from`, so apply them from the last to the first.
 */
export function changedSpans(from: string, to: string): Span[] {
  const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+/g) ?? []; // each line keeps its line break
  // Like compareTexts: texts too different to compare in a second are replaced as one span.
  const changes = diffArrays(lines(from), lines(to), { timeout: 1000 });
  if (!changes) return [changedSpan(from, to)];
  const spans: Span[] = [];
  let index = 0;
  changes.forEach((change, i) => {
    const text = change.value.join("");
    if (change.added && changes[i - 1]?.removed) return; // handled with the removed lines before it
    if (change.added || change.removed) {
      const next = changes[i + 1];
      const span = change.added ? changedSpan("", text) : changedSpan(text, next?.added ? next.value.join("") : "");
      spans.push({ ...span, index: index + span.index });
    }
    if (!change.added) index += text.length;
  });
  return spans;
}

/** The single span to replace in `from` to get `to`. Never starts or ends inside an emoji. */
export function changedSpan(from: string, to: string): Span {
  const shorter = Math.min(from.length, to.length);
  let start = 0;
  while (start < shorter && from[start] === to[start]) start++;
  if (isHigh(from, start - 1) && (isLow(from, start) || isLow(to, start))) start--;
  let end = 0;
  while (end < shorter - start && from[from.length - 1 - end] === to[to.length - 1 - end]) end++;
  const [fromEnd, toEnd] = [from.length - end, to.length - end];
  if (isLow(from, fromEnd) && (isHigh(from, fromEnd - 1) || isHigh(to, toEnd - 1))) end--;
  return { index: start, remove: from.length - end - start, insert: to.slice(start, to.length - end) };
}

// An emoji is stored as two halves: a "high" one, then a "low" one.
const isHigh = (text: string, i: number) => /[\ud800-\udbff]/.test(text[i] ?? "");
const isLow = (text: string, i: number) => /[\udc00-\udfff]/.test(text[i] ?? "");
