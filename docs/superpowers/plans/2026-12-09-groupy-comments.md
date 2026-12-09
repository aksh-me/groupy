# Groupy Plan 2, part 1: Comments, Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** People in a file can select text or code and comment. Threads show as chat bubbles in a right-hand panel and stay attached to their text while others edit. Replies, resolve, reopen, edit and delete all work, and everyone in the file sees changes without reloading.

**Architecture:**
- **Storage:** comments live in a new Postgres table guarded by RLS. Each thread's position in the text is stored as two encoded Yjs relative positions.
- **Live updates:** a browser that changes comments sends a `comments-changed` stateless ping over the file's existing Hocuspocus connection. The sync server relays it to the other connections on that file, and each browser re-reads comments through RLS.
- **Highlights:** drawn as editor decorations (ProseMirror plugin for documents, CodeMirror state field for code), never stored in the document.

**Tech Stack:**

| Layer | Tools |
|---|---|
| Web app | Next.js 16 (App Router), React 19, Tailwind 4 |
| Data | Supabase (Postgres + RLS) |
| Live sync | Hocuspocus 4.10 server and provider, Yjs |
| Document editor | TipTap 3 with `@tiptap/y-tiptap` |
| Code editor | CodeMirror 6 with `y-codemirror.next` |
| Tests | Vitest (shared, sync-server, RLS), Playwright (e2e) |

**Spec:** `docs/superpowers/specs/2026-12-09-groupy-plan2-design.md` (part 1 = section 8 item 1). It builds on `docs/superpowers/specs/2026-12-08-groupy-design.md` and `web/DESIGN.md`.

## Global Constraints

**Commits and Git:**
- No `Co-Authored-By: Claude` or "Generated with Claude Code" lines in commits or PR text.
- Never touch the GitHub org COMP6905F26.
- Work on branch `plan2-comments`. The spec is already committed there.

**Secrets and database:**
- Never print `.env*` values.
- The service-role key never goes into browser code.
- Claude never types keys or passwords.
- Database changes ship as a migration in `supabase/migrations/`.
- Aksh runs `supabase link` and `supabase db push` personally, **dev first** (project ref `zfmvasxbidzwrbvjlble`). The CLI is currently linked to prod, so it must be relinked to dev first.
- Prod gets the migration only after the PR's tests pass.

**Accessible names:**
- Existing accessible names stay exactly as they are; e2e depends on them.
- New controls are named in plain words: "Comment", "Reply", "Resolve", "Reopen", "Comments" (panel toggle and tab), "Versions" (tab), "Edit message", "Delete message", "Save", "Cancel".

**Look (`web/DESIGN.md`):**
- Violet `#7c5cff` (token `you`) only ever means *you*.
- Chat colours come from `userColor(userId, memberIds)` in `web/src/lib/collab/colors.ts`, always with ink text.
- Red and green are not used for comments.
- Shadows only on things that float.

**Comment rules (spec section 5):**
- Body is 1–2,000 characters and not blank. The database counts characters; an emoji is one.
- Anchors and the quote exist only on a thread's first message.
- Any member, including viewers, can read and post.
- Authors edit and delete their own messages.
- The workspace owner can delete any message.
- Deleting a thread's first message deletes the thread.
- Anyone in the workspace can resolve or reopen, but only through `set_thread_resolved`.
- Each row stores `author_name`, the author's display name at the time of writing. `author_id` is `on delete set null`.
- Someone who is no longer a member shows their stored name with a neutral grey dot (`#a7a2cf`) and a `bg-ground` bubble, never a chat colour.

**Panel:**
- Right-hand panel, about 320px wide, with tabs **Comments** (showing the open-thread count) and **Versions** (empty in this part: "Saved versions arrive in the next update.").
- Open by default at viewport width ≥ 1280px.
- A top-bar button toggles it.
- Below `lg` the panel opens as a full-height sheet over the page.

**Quotes:** a quote is stored up to 500 characters. Longer selections store the first 497 plus "…".

## Review Focus

1. **A viewer selects text to comment.** TipTap's default bubble-menu `shouldShow` hides itself when the editor isn't editable. A viewer must still get the **Comment** button. Tested in Task 8.
2. **Commenting while the sync server is down.** The comment still saves, because it goes to Supabase. Teammates see it once their live connection is back, because the panel re-reads on every successful re-sync, not only on a ping. Tested in Task 8.
3. **A selection that spans two paragraphs or list items.** The quote reads with a line break between blocks, and the highlight covers both. Tested in Task 8.
4. **Partly deleted versus fully deleted text.** A partly deleted range keeps highlighting what's left, with no tag. A fully deleted one shows "text was deleted". Tested in Task 8.
5. **Two people act on the same thread at once.** One resolves it while the other deletes it. This produces no error dialog and no stuck spinner, and both panels settle on the final state after the ping. Tested in Task 2 (database) and Task 8 (UI).

---

### Task 1: Shared comment rules

**Files:**
- Create: `packages/shared/src/comments.ts`
- Modify: `packages/shared/src/index.ts` (re-export)
- Test: `packages/shared/test/comments.test.ts`

**Interfaces:**
- Produces:
  - `MAX_COMMENT_LENGTH = 2000`
  - `MAX_QUOTE_LENGTH = 500`
  - `COMMENTS_CHANGED = "comments-changed"`
  - `validateCommentBody(raw: string): string`: trims, then throws `"Comment can't be empty"` or `"Comments must be 2000 characters or fewer"`, counting by code points like `validateName`.
  - `clipQuote(text: string): string`: at most 500 code points, otherwise the first 497 plus "…".
  - `type CommentRow`:
    ```ts
    {
      id: string; file_id: string; thread_id: string | null;
      author_id: string | null; author_name: string; body: string;
      anchor_start: string | null; anchor_end: string | null; quoted_text: string | null;
      resolved: boolean; created_at: string; edited_at: string | null;
    }
    ```
  - `type Thread = { root: CommentRow; replies: CommentRow[] }`
  - `groupThreads(rows: CommentRow[]): { open: Thread[]; resolved: Thread[] }`

- [ ] **Step 1: Write the failing tests**

```ts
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
```

- [ ] **Step 2: Run the tests and watch them fail.** Run `npm test -w packages/shared`. Expected: FAIL, because the exports don't exist yet.
- [ ] **Step 3: Implement `packages/shared/src/comments.ts`** and re-export it from `index.ts`. Open threads are sorted newest first by `root.created_at`.
- [ ] **Step 4: Run the tests again.** Run `npm test -w packages/shared`. Expected: all pass, including the existing tests.
- [ ] **Step 5: Commit** with message `feat(shared): comment rules and thread grouping`.

### Task 2: Database migration for comments

**Files:**
- Create: `supabase/migrations/20261210000000_comments.sql`
- Test: `tests/rls/comments.test.ts`

**Interfaces:**
- Consumes: `public.role_in(ws uuid) returns text` (existing), `public.profiles.display_name`.
- Produces:
  - **Table `public.comments`:** the columns of `CommentRow` (Task 1). `id uuid default gen_random_uuid()`, `file_id` → `files(id)` on delete cascade, `thread_id` → `comments(id)` on delete cascade, `author_id` → `auth.users(id)` on delete set null, `created_at default now()`.
  - **RPC `public.set_thread_resolved(p_thread uuid, p_resolved boolean) returns void`.**

**Rules to encode:**
- **Checks:**
  - body is 1–2,000 characters and `btrim(body) <> ''`
  - `quoted_text` is at most 500 characters
  - replies (`thread_id is not null`) have null anchors and quote
  - thread roots have non-null `anchor_start`, `anchor_end` and `quoted_text`
- **`before insert` trigger:**
  - Sets `author_id = auth.uid()` and copies `author_name` from `profiles.display_name`, so clients can't fake either.
  - For a reply, checks that the root exists, has `thread_id is null`, and has the same `file_id`.
- **`before update` trigger:** sets `edited_at = now()` when `body` changed.
- **Column privileges:** `revoke update on public.comments from authenticated; grant update (body) on public.comments to authenticated;`.
- **Policies:** each uses `public.role_in((select workspace_id from public.files where id = file_id))`.
  - select: not null
  - insert: not null and `author_id = auth.uid()`
  - update: `author_id = auth.uid()`
  - delete: `author_id = auth.uid()` or role is `'owner'`
- **`set_thread_resolved`:** `security definer`, `set search_path = ''`. It updates only `resolved` on a root, after checking that the caller's role in that file's workspace is not null. Otherwise it raises `'Not allowed'`. A missing thread is a silent no-op, not an error, which covers Review Focus 5. Grant execute to `authenticated` only.

- [ ] **Step 1: Write the failing RLS tests** in `tests/rls/comments.test.ts`. Use the pattern from `tests/rls/files.test.ts`, with owner, editor, viewer and outsider users and a workspace from `workspaceWith`. Required tests:

```ts
it("viewer posts a thread and a reply; author and name come from the login, not the request", ...)
  // insert with author_id: owner.id and author_name: "Fake" → row has author_id = viewer.id and author_name = viewer's display name
it("outsider can't read, post or resolve", ...)                  // select → [], insert → error, rpc → error "Not allowed"
it("editor can't edit someone else's message; author can, and edited_at is set", ...)
it("nobody can set resolved or anchors with a plain update", ...) // update({ resolved: true }) → error (column privilege)
it("any member, viewer included, resolves and reopens through set_thread_resolved", ...)
it("resolving a thread that was just deleted is a no-op, not an error", ...)
it("owner deletes anyone's message; editor can't; deleting a root deletes its replies", ...)
it("refuses blank, 2001-char bodies, anchors on replies, and replies across files", ...)
it("deleting the file deletes its comments", ...)
```

- [ ] **Step 2: Run them and watch them fail.** Run `npm run test:rls -- comments`. Expected: FAIL with "relation public.comments does not exist", because the migration isn't on dev yet.
- [ ] **Step 3: Write the migration.**
- [ ] **Step 4: STOP and hand off to Aksh.** Tell Aksh exactly these commands, then wait until they say it's done:
  ```
  supabase link --project-ref zfmvasxbidzwrbvjlble
  supabase db push
  ```
  Don't run them yourself; they need Aksh's database password.
- [ ] **Step 5: Run the RLS tests again.** Run `npm run test:rls`. Expected: every RLS test passes, the existing ones too. If a fix to the migration is needed, write a **new** migration file. Pushed migrations are never edited.
- [ ] **Step 6: Commit** with message `feat(db): comments table, rules and resolve function`.

### Task 3: Sync server relays pings and accepts renewed logins

**Files:**
- Modify: `sync-server/src/server.ts`
- Test: `sync-server/test/stateless.test.ts` (new); `sync-server/test/auth.test.ts` (add the token test)

**Interfaces:**
- Consumes: `COMMENTS_CHANGED` from `@groupy/shared`; `authorize` from `./auth`.
- Produces the server behaviour the browser relies on:
  - **Pings:** a stateless payload equal to `COMMENTS_CHANGED` is re-sent to every **other** connection on the same document. Any other payload is dropped.
  - **Renewed logins:** a token sync (`provider.sendToken()`) whose token authorizes the **same user** for the same file replaces `connection.context.token`, so the periodic re-check no longer resets the connection every hour. A token for a different user, or one that's refused, closes the connection with `ResetConnection`.

- [ ] **Step 1: Write the failing tests.** Use the helpers in `sync-server/test/helpers.ts` (`startServer`, `connect`, `createTestUser`, `workspaceWith`).

```ts
it("a comments-changed ping reaches the other people in the file only", ...)
  // A, B in file 1; C in file 2 (same workspace). A.provider.sendStateless("comments-changed")
  // → B's onStateless receives "comments-changed" within 2 s; A and C receive nothing.
it("a viewer's ping is relayed too", ...)
it("other stateless payloads are dropped", ...)            // A sends "hello" → B receives nothing in 1 s
it("a renewed token for the same user replaces the stored one without a reconnect", ...)
  // connect A; sign A in again (signInWithPassword) for a fresh token; set provider.configuration.token to it; await sendToken();
  // within 2 s: server.hocuspocus.documents.get(fileId)!.getConnections()[0]!.context.token === fresh token, and A.closes === 0.
it("a token for another user closes the connection", ...)  // sendToken with B's token on A's provider → A.closes >= 1
```

The `connect` helper takes a fixed token. Extend it in `helpers.ts` with an optional `onStateless` collector. Set the provider's `configuration.token` before calling `sendToken()`.

- [ ] **Step 2: Run the tests and watch them fail.** Run `npm test -w sync-server`. Expected: FAIL. The ping isn't relayed, and the old token is kept.
- [ ] **Step 3: Implement the two hooks in `createServer`.**
  - `onStateless({ payload, document, connection })`: if `payload === COMMENTS_CHANGED`, call `document.broadcastStateless(payload, (c) => c !== connection)`.
  - `onTokenSync({ token, connection, documentName })`: call `authorize(token, documentName, admin)`. If the grant's `userId` equals `connection.context.userId`, set `connection.context.token = token`; otherwise call `connection.close(ResetConnection)`. A `TemporaryError` keeps the old token.
- [ ] **Step 4: Run the tests again.** Run `npm test -w sync-server`. Expected: everything passes, including the existing auth, persistence, resilience and revocation tests.
- [ ] **Step 5: Commit** with message `feat(sync): relay comment pings; accept renewed logins without reconnecting`.

### Task 4: Browser connection sends renewed tokens and exposes pings

**Files:**
- Modify: `web/src/lib/collab/useCollab.ts`

**Interfaces:**
- Produces (added to `useCollab`'s return): `synced: number`, a counter that increments on every `onSynced`, including re-syncs after a reconnect. Task 6 re-reads comments whenever it changes (Review Focus 2).
- Pings use `provider.sendStateless(COMMENTS_CHANGED)` and `provider.on("stateless", …)` directly. Nothing new is wrapped.

- [ ] **Step 1: Wire the token renewal.** In the effect, subscribe to `supabase.auth.onAuthStateChange`. On `"TOKEN_REFRESHED"`, call `void provider.sendToken()`. Unsubscribe in the cleanup. The server side of this is tested in Task 3. This wiring is a single line, so it gets no separate test.
- [ ] **Step 2: Add the `synced` counter** through `onSynced`.
- [ ] **Step 3: Check it.** Run `npm run typecheck -w web && npm run lint -w web`. Expected: clean.
- [ ] **Step 4: Run the existing e2e suite.** Run `npx playwright test e2e/collab.spec.ts` in `web/`. Expected: all pass.
- [ ] **Step 5: Commit** with message `feat(web): send renewed logins to the sync server`.

### Task 5: Anchors and highlights

**Files:**
- Create: `web/src/lib/collab/anchors.ts`
- Create: `web/src/components/editors/comment-highlights.ts` (TipTap extension and CodeMirror field)

**Interfaces:**
- Produces:
  - `type Range = { from: number; to: number }`
  - `type Anchor = { start: string; end: string }`: base64 of `Y.encodeRelativePosition`.
  - **Documents:**
    - `docAnchor(state: EditorState, range: Range): Anchor` uses `absolutePositionToRelativePosition(pos, fragment, mapping)` from `@tiptap/y-tiptap`. The fragment and mapping come from `ySyncPluginKey.getState(state)`, which holds `type` and `binding.mapping`.
    - `docRange(state: EditorState, anchor: Anchor): Range | null` uses `relativePositionToAbsolutePosition`. It returns null when the range is empty or can't be resolved.
  - **Code:**
    - `codeAnchor(text: Y.Text, range: Range): Anchor` uses `Y.createRelativePositionFromTypeIndex`, with association `-1` for the end.
    - `codeRange(doc: Y.Doc, anchor: Anchor): Range | null` uses `Y.createAbsolutePositionFromRelativePosition`. It returns null when empty.
  - `type Highlight = Range & { threadId: string; color: string; active: boolean }`
  - **TipTap:** `CommentHighlights.configure({ onOpen(threadId: string) })`. Set highlights with `editor.commands.setCommentHighlights(highlights: Highlight[])`, which goes through plugin meta.
    - Decorations are `Decoration.inline` with style `background: <color>33; border-bottom: 2px solid <color>`. An active highlight uses `<color>66`.
    - Each decoration carries `data-thread`, and clicking one calls `onOpen`.
  - **CodeMirror:** `commentHighlights(onOpen: (threadId: string) => void): Extension` plus `setCommentHighlights: StateEffectType<Highlight[]>`. They use `Decoration.mark` with the same styles and click behaviour.

- [ ] **Step 1:** Implement both files. They need a live editor, so they are proven by the e2e tests in Task 8 (anchors survive edits, deleted text resolves to null). Add no unit tests here: a browser-free test of ySyncPlugin mappings would test a mock, not the behaviour.
- [ ] **Step 2: Check it.** Run `npm run typecheck -w web && npm run lint -w web`. Expected: clean.
- [ ] **Step 3: Commit** with message `feat(web): comment anchors and highlights for documents and code`.

### Task 6: Comments data hook

**Files:**
- Create: `web/src/components/comments/useComments.ts`

**Interfaces:**
- Consumes:
  - `groupThreads`, `validateCommentBody`, `clipQuote` and `COMMENTS_CHANGED` from `@groupy/shared`
  - `provider` and `synced` from `useCollab` (Task 4)
  - `createClient` from `@/lib/supabase/client`
- Produces:
  ```ts
  useComments(fileId: string, provider: HocuspocusProvider | undefined, synced: number): {
    open: Thread[]; resolved: Thread[]; loading: boolean; error: string | null;
    start(anchor: Anchor, quote: string, body: string): Promise<string | null>; // returns the new thread id or null on error
    reply(threadId: string, body: string): Promise<boolean>;
    edit(id: string, body: string): Promise<boolean>;
    remove(id: string): Promise<boolean>;
    setResolved(threadId: string, resolved: boolean): Promise<boolean>;
  }
  ```

**Behaviour:**
- Reads `comments` for the file, ordered by `created_at`.
- Re-reads on mount, whenever `synced` changes, and 150 ms after a `COMMENTS_CHANGED` stateless message. Messages arriving within those 150 ms share one read.
- Every successful write re-reads, then sends `COMMENTS_CHANGED`.
- Validation errors and database errors become `error`, in plain words. They never throw into React.
- A delete or resolve that affects nothing counts as success, because someone else got there first (Review Focus 5).

- [ ] **Step 1:** Implement the hook. It's covered by the e2e tests in Task 8.
- [ ] **Step 2: Check it.** Run `npm run typecheck -w web && npm run lint -w web`. Expected: clean.
- [ ] **Step 3: Commit** with message `feat(web): comments data hook with live refresh`.

### Task 7: Side panel, chat-bubble threads, Comment button

**Files:**
- Create: `web/src/components/comments/FilePanel.tsx`: tabs, open/closed state, sheet below `lg`.
- Create: `web/src/components/comments/CommentsTab.tsx`: composer, open threads, "▸ N resolved" fold.
- Create: `web/src/components/comments/ThreadCard.tsx`: quote, bubbles, reply box, Resolve/Reopen, message menu.
- Create: `web/src/components/comments/CommentButton.tsx`: the floating button by a selection.
- Modify: `web/src/components/editors/LiveFile.tsx`: panel layout, toggle in the TopBar, new props down to editors.
- Modify: `web/src/components/editors/DocEditor.tsx`: register `CommentHighlights`, and add a `BubbleMenu` from `@tiptap/react/menus` with `shouldShow` true when the selection is non-empty, **regardless of `isEditable`**.
- Modify: `web/src/components/editors/CodeEditor.tsx`: register `commentHighlights`, and a floating `CommentButton` placed with `view.coordsAtPos(selection.to)`.
- Modify: `web/src/app/w/[workspaceId]/f/[fileId]/page.tsx`: pass `isOwner` (role is owner) for the owner-delete menu.

**Interfaces:**
- Consumes: Tasks 5 and 6, `userColor(id, memberIds)`, `YOU_COLOR`.
- Produces (props):
  - `DocEditor` and `CodeEditor` gain `highlights: Highlight[]`, `onOpenThread(threadId)` and `onComment(anchor: Anchor, quote: string)`.
  - `LiveFile` owns `useComments`, the active thread id, the draft (anchor plus quote) and the panel's open state.
  - Highlights are recomputed from `open` threads on each editor update.
  - A thread whose range is null gets the tag "text was deleted".

**Exact copy and look** (from the spec and the approved mockup `.superpowers/brainstorm/*/content/comments-panel.html`, option A):
- **Bubbles:** teammates are left-aligned with a `<color>33` background. Their name is bold in ink text with the time after it, both above the bubble. Your own bubbles are right-aligned on `you-soft`, labelled "You".
- **Former members** (author id not in `memberIds`): the stored `author_name`, a grey dot `#a7a2cf` and a `bg-ground` bubble.
- **Quote:** a 3px left rule in the thread starter's colour.
- **Deleted text:** the tag "text was deleted" in `bg-warn-soft text-warn-text`.
- **Times:** `ago()` from `web/src/lib/time.ts`; "(edited)" after the time when `edited_at` is set.
- **Composer:** the placeholder "Write a comment…" with **Comment** and **Cancel** buttons. Replies use the placeholder "Reply…" with a **Reply** button. Enter sends; Shift+Enter makes a new line.
- **Message menu:** a "⋯" button, `aria-label="Message options"`, holding **Edit message** and **Delete message** for your own messages. The owner also gets **Delete message** on others' messages. Deleting a thread's first message asks "Delete this thread and its replies?" with **Delete** and **Cancel**.
- **Resolve:** **Resolve** on open threads and **Reopen** in the resolved fold.
- **Comment button:** its touch target is at least 44px on touch screens.
- **Panel:**
  - Its root is `<aside aria-label="Comments and versions">`.
  - The tabs are a `role="tablist"`.
  - The toggle reads `Comments` plus the open count, with `aria-expanded`.
  - The empty state reads "No comments yet. Select text and press Comment to start one."
  - The Versions tab reads "Saved versions arrive in the next update."

- [ ] **Step 1:** Build the components and wire them into `LiveFile`, `DocEditor` and `CodeEditor`.
- [ ] **Step 2: Check it.** Run `npm run typecheck -w web && npm run lint -w web`. Expected: clean.
- [ ] **Step 3: Run the existing e2e suite.** Run `npx playwright test` in `web/`. Expected: all 29 existing tests pass; the panel must not break any accessible name.
- [ ] **Step 4: Commit** with message `feat(web): comments panel with chat-bubble threads`.

### Task 8: Two-person e2e for comments

**Files:**
- Create: `web/e2e/comments.spec.ts`. Copy the setup from `e2e/collab.spec.ts`: an in-process sync server on port 1234, alice as owner, bob as editor, viewer as viewer, and the helpers `open`, `newFile` and `connected`.

**Required tests (each in its own browser contexts):**

```ts
test("alice comments on a sentence; bob sees the thread and highlight without reloading", ...)
test("bob replies and resolves; alice sees the reply, then the thread folds into '1 resolved', and Reopen brings it back", ...)
test("a viewer selects text, gets the Comment button, and posts a thread", ...)          // Review Focus 1
test("a selection across two paragraphs quotes both lines and highlights both", ...)       // Review Focus 3
test("deleting part of the text keeps the highlight; deleting all of it tags 'text was deleted'", ...)  // Review Focus 4
test("a comment on code stays on its line while bob adds lines above it", ...)
test("author edits own message (shows '(edited)'); editor has no Edit on others'; owner deletes bob's message", ...)
test("a comment made while the sync server is down reaches bob once it is back", ...)     // Review Focus 2; uses stopSync/startSync
test("resolving and deleting the same thread at once settles without an error", ...)     // Review Focus 5
```

- [ ] **Step 1: Write the tests and run them.** Run `npx playwright test e2e/comments.spec.ts --reporter=line` in `web/`. Expected: all pass. If one fails, fix the code from Tasks 5–7, not the test, unless the test is wrong about the spec.
- [ ] **Step 2: Run the full suite.** Run `npx playwright test --reporter=line`, then `npm test`, then `npm run test:rls`. Expected: everything passes.
- [ ] **Step 3: Commit** with message `test(e2e): two-person comments`.

### Task 9: Record the new components in DESIGN.md

**Files:**
- Modify: `web/DESIGN.md`: under `## Components`, add `### File Panel` and `### Comment Threads`, describing what Task 7 shipped (bubble rules, the former-member grey, quote rule, deleted tag). Also refresh `web/.impeccable/design.json` to match, adding only the new components.

- [ ] **Step 1:** Write both sections from the shipped code. Write nothing that isn't in the code.
- [ ] **Step 2: Run the design detector.** Run `"C:/Users/ASUS/.claude/plugins/cache/impeccable/impeccable/4.13.1/skills/impeccable/scripts/impeccable" detect --json web/src`. Expected: no new findings beyond the known advisory gutter colour.
- [ ] **Step 3: Commit** with message `docs(design): file panel and comment threads`.

### Task 10: Ship part 1

- [ ] **Step 1:** Push `plan2-comments` and open a PR to `main` titled "Comments". The body lists the features, the migration and the test counts, with no Claude attribution.
- [ ] **Step 2: STOP and hand off to Aksh.** After the PR's checks pass and Aksh has tried the Vercel preview, Aksh does three things:
  - pushes the migration to **prod**: `supabase link --project-ref mozqhthcnjitsybkytvb`, then `supabase db push`
  - merges the PR
  - waits for Render to redeploy the sync server

  The relay hook needs the redeploy, so comments update live only after it.
