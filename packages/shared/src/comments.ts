export const MAX_COMMENT_LENGTH = 2000;
export const MAX_QUOTE_LENGTH = 500;
export const COMMENTS_CHANGED = "comments-changed";

/** Returns the trimmed comment body, or throws a message that can be shown to the user. */
export function validateCommentBody(raw: string): string {
  const body = raw.trim();
  if (body.length === 0) throw new Error("Comment can't be empty");
  // Count characters like the database does: an emoji is one character, not two.
  if ([...body].length > MAX_COMMENT_LENGTH) throw new Error(`Comments must be ${MAX_COMMENT_LENGTH} characters or fewer`);
  return body;
}

/** Shortens a quoted passage to at most MAX_QUOTE_LENGTH characters, ending with an ellipsis when cut. */
export function clipQuote(text: string): string {
  const chars = [...text];
  if (chars.length <= MAX_QUOTE_LENGTH) return text;
  // Keep the result at exactly MAX_QUOTE_LENGTH code points, counting the ellipsis.
  return chars.slice(0, MAX_QUOTE_LENGTH - 1).join("") + "…";
}

export type CommentRow = {
  id: string; file_id: string; thread_id: string | null;
  author_id: string | null; author_name: string; body: string;
  anchor_start: string | null; anchor_end: string | null; quoted_text: string | null;
  resolved: boolean; created_at: string; edited_at: string | null;
};

export type Thread = { root: CommentRow; replies: CommentRow[] };

/** Nests replies under their root comment. Open threads are newest first; replies are oldest first. */
export function groupThreads(rows: CommentRow[]): { open: Thread[]; resolved: Thread[] } {
  const replies = new Map<string, CommentRow[]>();
  for (const r of rows) {
    if (r.thread_id === null) continue;
    replies.set(r.thread_id, [...(replies.get(r.thread_id) ?? []), r]);
  }
  const threads: Thread[] = rows
    .filter((r) => r.thread_id === null)
    .map((root) => ({
      root,
      replies: (replies.get(root.id) ?? []).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    }));
  const open = threads.filter((t) => !t.root.resolved).sort((a, b) => b.root.created_at.localeCompare(a.root.created_at));
  const resolved = threads.filter((t) => t.root.resolved);
  return { open, resolved };
}
