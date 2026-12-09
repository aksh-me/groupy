# Groupy Plan 2: comments, versions, red/green comparison, restore, README

Date: 2026-12-09. This builds on the main design (`2026-12-08-groupy-design.md`, sections 3 items 7–11 and 8) and on the shipped look (`web/DESIGN.md`). Where this document differs from the main design, this one wins. Each difference is marked **(changed)**.

## 1. Why

Groupy is a portfolio project for internship applications in St. John's. Comments, versions and the red/green comparison are what make it read as a real collaboration tool rather than a demo: a recruiter can see "like a GitHub pull request, but for a group report". Aksh must be able to explain every part in an interview, so the simplest design that does the job wins over a cleverer one.

## 2. Goals

1. **Comments.** Select text in a document (or lines of code) and comment. Comments form a thread with replies. A thread can be resolved and reopened. A comment stays attached to its text while people edit around it. If its text is deleted entirely, the thread stays visible, tagged "text was deleted", showing the quoted original. Viewers can comment.
2. **Versions.** Editors save a version with a name. The list shows name, author (with their chat colour dot) and time.
3. **Red/green comparison.** Pick any version and compare it with the current text or with another version. Removed lines red, added lines green, unchanged stretches folded. Changed words inside a changed line are marked too.
4. **Restore.** Editors restore an older version. Restoring first saves the current text as an automatic version named `Before restoring "<name>"`, so a restore never loses work. Comments on text the restore didn't change stay attached.
5. **README** in the fraud project's style.

## 3. Non-goals and anti-goals

- **Not** live tracked changes or suggestion mode. Red/green is only between saved versions.
- **Not** @mentions, notifications, emoji reactions, or comments on images.
- **Not** deleting or renaming versions. A version lives until its file is deleted. *(Claude's call: keeps the history honest and the rules short.)*
- **Not** a separate comparison page or link. The comparison opens in place (Aksh's pick).
- **Anti-goal:** anything that makes a restore lose work, or lets someone outside a workspace see its comments or versions.
- **Anti-goal:** breaking the Group Chat look or the e2e accessible names already in place.

## 4. What it looks like (decided with Aksh, mockups in `.superpowers/brainstorm/`)

### Side panel
The file page gets a **right-hand panel** (about 320px wide) with two tabs: **Comments** (with an open-thread count) and **Versions**.
- The panel is open by default at 1280px and wider. A button in the top bar toggles it.
- Below `lg` it opens as a full-height sheet over the page from that same button.
- Viewers see both tabs.

### Comments tab: chat bubbles (Aksh's pick: A)
- **A thread** is a card with the quoted text at the top. The quote has a left rule in the commenter's chat colour.
- **Messages** are bubbles. Teammates' bubbles are tinted in their chat colour (about 20% opacity) and sit on the left, with name and time above them in ink text. Your own messages sit on the right in violet-soft, labelled "You". "Violet is you" holds.
- **Each open thread** has a "Reply…" box and a **Resolve** button.
- **Resolved threads** fold into a "▸ N resolved" row at the bottom. Opening it lists them with a **Reopen** button each.
- **Deleted text:** a thread whose text is gone gets the warn-coloured tag "text was deleted". It still shows its quote.
- **In the text:** commented text has a soft highlight in the first commenter's colour, drawn as a decoration, never stored in the document. Clicking a thread scrolls to its text and strengthens that highlight. Clicking highlighted text opens its thread.
- **Starting a comment:** when text is selected, a small **Comment** button floats by the selection (documents and code). Clicking it opens a new-thread composer at the top of the Comments tab, showing the quote. *(Claude's call.)*
- **Your own messages:** edit and delete through a small menu on each. An edited message shows "(edited)". The workspace owner can delete anyone's message. Deleting a thread's first message deletes the whole thread.

### Versions tab
- At the top, for editors only: a "Name this version" field and a **Save** button.
- Then the list, newest first:
  - First, a fixed **Current text** row.
  - Each saved version shows its name, the author's colour dot and name, and the time.
  - Automatic versions carry a small "automatic" tag.
- Each version row has **Compare** for everyone and **Restore** for editors.

### Comparison: in place (Aksh's pick: A)
- **Compare** swaps the document or code for the comparison. The Versions panel stays open, so clicking Compare on another row updates it straight away.
- The bar above the comparison reads: "<older> → <newer>", then the counts of added and removed lines (green "+N", red "−N"), then a **Back to editing** button.
- It compares the chosen version with **Current text** by default. To compare two saved versions, the newer one becomes the right side: clicking Compare on a second row while comparing replaces the left side. *(Claude's call; the plan may refine the exact click rule, but any version against any version must be reachable.)*
- **Line colours:** removed lines use a danger-soft background and added lines a green background. Changed words are marked darker inside those lines. Unchanged stretches longer than 3 lines fold into "⋯ N unchanged lines (show)".
- **Diff colours:** two new tokens, `diff-del` and `diff-add`, with their word-mark variants. They are used **only** by the comparison. The chat palette is unchanged: comment bubbles and highlights use chat-colour tints, never the diff tokens. A unit test keeps the diff tokens out of the code highlight palette. *(Claude's call; DESIGN.md gains the tokens.)*
- **One fixed scale:** every comparison uses the same font size and line rhythm, whatever the file type.

## 5. How it's built

### Approaches considered

| Choice | Picked | Not picked, and why |
|---|---|---|
| Where restore runs | **In the restoring editor's browser.** It rebuilds the old content and applies only the differences to the live document. Everyone receives it like normal typing, and the sync server already rejects viewers' edits. **(changed)** | On the sync server, as the main design said: a new message type plus the same rebuild code on the server, for the same result. |
| How others see new comments live | **A "comments changed" ping over the file's existing live connection** (Hocuspocus stateless message). On a ping, each browser re-reads comments through the database rules. **(changed)** | Supabase Realtime, as the main design said: another channel to secure, and its delete events can leak ids across workspaces (a known deferred issue). |
| What a version stores | **A content snapshot:** the document as ProseMirror JSON, or the code as plain text, plus the plain-text rendering used for comparisons. **(changed)** | The raw Yjs state: it grows with every edit ever made, and restore only needs the content. |
| Comparison | **jsdiff in the browser**, lines first, then words within changed line pairs. | Server-side diff: not needed, since both sides are already in the browser. |
| Comment anchors | **Yjs relative positions** (start and end), stored with the quoted text, as the main design said. | Marks stored in the document: they would show up in versions and comparisons and could be edited away. |

### Data (one new migration, RLS on both tables)

- **Authors who leave:** each comment and version row stores the author's **display name at the time of writing** (`author_name`). The author id is kept with `on delete set null`, so deleting an account never deletes history. In the panel, someone who is no longer a member shows their stored name with a neutral grey dot instead of a chat colour, so their old colour can never clash with a current member's. *(Claude's call.)*
- **`versions`** (id, file_id → files on delete cascade, name, created_by, author_name, created_at, is_automatic, content jsonb, plain_text text)
  - Members of the file's workspace can read.
  - Editors and the owner can insert, as themselves.
  - No updates or deletes.
  - Name rules: reuse `is_clean_name` or similar, max 120 characters.
- **`comments`** (id, file_id → files on delete cascade, thread_id → comments on delete cascade, null for a thread's first message, author_id, author_name, body, anchor_start, anchor_end, quoted_text, resolved, created_at, edited_at)
  - Any member, viewers included, can read and insert as themselves.
  - Authors can update the body of their own messages.
  - Authors can delete their own messages, and the workspace owner can delete any message.
  - Resolve and reopen go through a small `set_thread_resolved(thread, resolved)` database function, so any member can flip `resolved` without being able to edit others' text. The function checks membership itself.
  - Anchors and the quote live only on a thread's first message.
  - Body limit is 2,000 characters.
- **Size cap:** Plan 1 never set a file size limit, and Plan 2 doesn't add one for live files. Versions get their own database check instead: `plain_text` up to 1 MB and `content` up to 2 MB. A save over the limit is refused with a plain message. The README states both numbers. At those caps the free 500 MB database still holds hundreds of large versions; typical reports are a few KB. *(Claude's call.)*

### Browser pieces

- **Plain-text rendering** (shared, unit-tested): a document becomes Markdown-style lines:
  - headings as `#`/`##` lines
  - list items as `- `/`1. `
  - code blocks fenced
  - paragraphs as lines
  - images as `[image: filename]`

  Code stays as is.
- **Anchors:** documents use TipTap's Yjs binding (`absolutePositionToRelativePosition` / `relativePositionToAbsolutePosition` in `@tiptap/y-tiptap`). Code uses `Y.createRelativePositionFromTypeIndex` on the shared text. A thread whose anchor resolves to an empty range is shown as "text was deleted".
- **Highlights:** documents get a ProseMirror decoration plugin, and code gets a CodeMirror mark decoration. Both are rebuilt when comments or the document change.
- **Restore:**
  1. Save the automatic version.
  2. Rebuild the old content.
  3. Apply only the differences in one transaction. Documents use `updateYFragment` from `@tiptap/y-tiptap`. Code replaces just the changed span of the shared text.
  4. Ping "comments changed" so anchors re-resolve.

  Restore is disabled while not connected.
- **Live ping:** the sync server gets an `onStateless` hook. It forwards a ping only if the payload is exactly the comments-changed message, and only to that file's connections. Viewers may send it.

### Mobile

- The panel becomes a full-height sheet.
- The comparison stacks: line numbers are hidden and the bar wraps.
- The floating Comment button keeps a touch target of at least 44px.

## 6. Testing and "done when"

**Tests:**
- **Unit (Vitest):**
  - plain-text rendering, including every node type and images
  - diff grouping: fold runs longer than 3, word marks inside changed pairs
  - comment rules in `@groupy/shared`
- **Database rules (the existing RLS suite):**
  - a non-member can't read either table
  - a viewer can comment but can't save versions
  - an editor can't edit others' comments
  - anyone can resolve only through the function
  - the owner can delete any comment
- **Sync server:** a ping reaches only the same file's connections. A non-ping stateless payload is dropped.
- **Two-person e2e (Playwright):**
  - one person comments and the other sees it without reloading
  - a reply and a resolve show up on both sides
  - a version is saved, edited and compared, showing red and green lines
  - a restore brings the old text back, creates the automatic version, and keeps a comment on unchanged text attached
  - a viewer sees Compare but not Save or Restore
- Existing tests stay green. Accessible names of new controls are plain words: "Comment", "Reply", "Resolve", "Reopen", "Save version", "Compare", "Restore", "Back to editing".

**Done when:**
1. All of goal 1–4 works on the live site with two people on different computers.
2. A non-member can't see a workspace's comments or versions, proven by tests.
3. The README tells the story below.

## 7. README (fraud-project style)

The sections, in order:
- **Title and one-line pitch**, a screenshot, and the live link.
- **Why I built it.**
- **Features.**
- **How it works:** the architecture diagram, and the CRDT idea in plain words ("everyone's edits merge like…").
- **How comments stay attached.**
- **How restore never loses work.**
- **Limits:** these are stated honestly:
  - the Render free tier sleeps
  - Google sign-in is in testing mode
  - restore may detach comments on heavily restructured documents
  - the size limits
- **Run it locally.**
- **Tests.**
- **Tech stack.**
- **What I learned.**
- **Built with AI assistance.**

## 8. Order of work (two pull requests)

1. **Comments:** migration, panel shell with both tabs (Versions empty), comments end to end, live ping. It also includes one deferred Plan 1 fix: reconnecting cleanly when the login token renews every hour, because a dropped connection would also drop comment pings. Ship and deploy.
2. **Versions, comparison and restore**, including the "comment survives restore" test. Then the **README**. Ship and deploy.

Each part needs a migration, pushed to **dev first**, tested, then prod. Aksh runs `supabase link` and `db push`. The CLI is currently linked to prod, so relink to dev before the first push.

The other deferred Plan 1 review items stay deferred and are listed in the README's limits where they affect users. *(Claude's call.)*

## 9. Left to the builder

- Exact spacing and motion inside the panel, within DESIGN.md.
- Exact debounce for re-reading comments after a ping.
- Keyboard shortcut for "Comment" (if any).
- Green values for added lines, kept within contrast rules and added to DESIGN.md as diff tokens.
