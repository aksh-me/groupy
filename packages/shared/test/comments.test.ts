import { describe, expect, it } from "vitest";
import { clipQuote, groupThreads, validateCommentBody, type CommentRow } from "../src";

const row = (o: Partial<CommentRow>): CommentRow => ({ id: "x", file_id: "f", thread_id: null, author_id: "u", author_name: "U", body: "b",
  anchor_start: "a", anchor_end: "b", quoted_text: "q", resolved: false, created_at: "2026-12-09T10:00:00Z", edited_at: null, ...o });

describe("validateCommentBody", () => {
  it("trims and keeps inner newlines", () => expect(validateCommentBody("  hi\nthere ")).toBe("hi\nthere"));
  it("refuses blank", () => expect(() => validateCommentBody(" \n ")).toThrow("Comment can't be empty"));
  it("allows 2000 emoji, refuses 2001", () => {
    expect(validateCommentBody("😀".repeat(2000))).toHaveLength(4000);
    expect(() => validateCommentBody("a".repeat(2001))).toThrow("Comments must be 2000 characters or fewer");
  });
});

describe("clipQuote", () => {
  it("keeps short quotes", () => expect(clipQuote("tray return")).toBe("tray return"));
  it("clips to 500 with an ellipsis", () => {
    const q = clipQuote("x".repeat(600));
    expect([...q]).toHaveLength(500);
    expect(q.endsWith("…")).toBe(true);
  });
});

describe("groupThreads", () => {
  it("nests replies oldest-first, newest thread first, resolved separate", () => {
    const rows = [
      row({ id: "t1", created_at: "2026-12-09T10:00:00Z" }),
      row({ id: "t2", created_at: "2026-12-09T11:00:00Z", resolved: true }),
      row({ id: "r2", thread_id: "t1", created_at: "2026-12-09T10:05:00Z", anchor_start: null, anchor_end: null, quoted_text: null }),
      row({ id: "r1", thread_id: "t1", created_at: "2026-12-09T10:01:00Z", anchor_start: null, anchor_end: null, quoted_text: null }),
    ];
    const { open, resolved } = groupThreads(rows);
    expect(open.map((t) => t.root.id)).toEqual(["t1"]);
    expect(open[0]!.replies.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect(resolved.map((t) => t.root.id)).toEqual(["t2"]);
  });
  it("drops replies whose thread is missing (deleted mid-fetch)", () => {
    expect(groupThreads([row({ id: "r", thread_id: "gone" })])).toEqual({ open: [], resolved: [] });
  });
});
