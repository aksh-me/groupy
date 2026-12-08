# Groupy — write documents and code together, live — Design

**Date:** 2026-12-08 · **Status:** approved 2026-12-08 · **Repo:** `aksh-me/groupy` (to be created)


## 1. Intent and why

Aksh is an MSc Computer Science student in St. John's, NL, building portfolio projects for internship applications. This is project #5 on the roadmap: the first app with **real users, logins, a database and live data**. It targets local companies that build collaborative software (CoLab Software: design review; Celtx: collaborative scriptwriting).

It must also be genuinely useful: Aksh and classmates should be able to use it for group assignments, writing the report and the code together.

Two things matter as much as the features:
- **Explainable.** Aksh is a beginner who builds with AI. Every part must be something Aksh can explain in an interview. That's why the live-sync server is ours (not a paid black box), and why code is commented for a reader, not just written for a machine.
- **Honest.** Like the fraud project, the README states what it does, what it doesn't, and its limits.

## 2. What it is

A web app where a group shares a **workspace** containing **documents** and **code files** that several people edit **at the same time**, with **comments**, **saved versions** and a **red/green comparison** between versions (like a GitHub pull request).

### Goals (v1)

1. **Sign in** with Google or GitHub.
2. **Workspaces.** Anyone signed in can create one (e.g. "COMP 6905 Group Project") and becomes its **owner**.
3. **Invite by link.** The owner creates an invite link that grants a role. Links expire after 7 days and can be revoked. Opening a valid link while signed in joins the workspace.
4. **Roles.**
   | Role | Read | Comment | Edit files, save/restore versions | Create/rename/delete files | Invite, change roles, remove members, delete workspace |
   |---|---|---|---|---|---|
   | Owner | ✅ | ✅ | ✅ | ✅ | ✅ |
   | Editor | ✅ | ✅ | ✅ | ✅ | ❌ |
   | Viewer | ✅ | ✅ | ❌ | ❌ | ❌ |
   Members can leave a workspace. The owner can't leave (they delete it instead). Exactly one owner per workspace.
5. **Two kinds of files** in a flat list per workspace (no folders):
   - **Document:** rich text: headings, bold, italic, bullet and numbered lists, links, code blocks, and **images** (uploaded, stored in Supabase Storage).
   - **Code file:** a code editor with syntax colours chosen from the file extension: Python, JavaScript, TypeScript, Java, C, C++, HTML, CSS, SQL, Markdown; anything else is plain text.
6. **Live editing together.** Everyone with the file open sees edits appear in real time, and sees each other's **cursors and selections labelled with names** in distinct colours, plus avatars of who is currently in the file.
7. **Comments.** Select text (or lines of code) → comment. Comments form a **thread** with replies. A thread can be **resolved** and reopened. The comment stays attached to the text it was made on even as others edit around it. If that text is deleted entirely, the thread stays visible, marked "text was deleted", showing the quoted original. Viewers can comment.
8. **Versions.** Editors can **save a version** with a name ("Draft 1 – before meeting"). A version list shows name, author and time.
9. **Red/green comparison.** Pick any two versions (or a version vs. the current text) → line-by-line diff: removed lines red, added lines green, unchanged lines collapsible. For documents, the comparison runs on a plain-text rendering of the document (headings, list markers and paragraphs as Markdown-style lines; images shown as `[image: filename]`).
10. **Restore a version.** Editors can restore an older version. Restoring first saves the current text as an automatic version ("Before restoring 'Draft 1'"), so a restore can never lose work.
11. **Deployed** with a public URL, and a README in the same style as the fraud project.

### Non-goals (v1, may come later)

- **Running code.** Write and review only. (Running other people's code safely is its own security project.)
- Importing or exporting `.docx`, `.pdf` or existing source files. (Copy-paste works.)
- Folders, file search, offline editing, mobile-specific layouts (it should still be usable on a phone, just not optimised).
- Email notifications or email invites (invite links are shared by the owner, e.g. in a group chat).
- Word-style "suggestion mode" / live tracked changes. Red/green is between **saved versions**.
- Chat, video, AI features, payments, pinned comments on standalone uploaded images.

### Anti-goals (failure even if it "works")

- **Losing someone's edits.** The worst possible bug. Edits must survive a refresh, two people typing in the same sentence, a dropped connection, and a server restart.
- **Someone outside a workspace can read or change anything in it**, through the website, the sync server or the database directly.
- A demo that only works on localhost.
- A core part Aksh can't explain.

## 3. Constraints

- **Free tiers only.** Vercel Hobby (website), Supabase Free (auth, Postgres, storage, realtime: 500 MB database, 1 GB storage; free projects pause after 7 days without activity), Render Free (sync server: sleeps after 15 minutes idle, so the first visit after a quiet period waits ~30–60 seconds while it wakes; the README says so).
- **TypeScript** everywhere.
- Development on **Windows**.
- Git workflow as in the fraud project: a branch and pull request per feature, CI must pass, no AI attribution lines in commits or PRs.
- Secrets in `.env` files that are never committed; the Supabase **service-role key** exists only on servers, never in the browser.

## 4. Approaches considered

All three share Next.js + Supabase + TipTap + CodeMirror + Yjs. They differ in what passes edits between browsers.

| | Approach | Trade-off |
|---|---|---|
| **✅ Chosen** | **Own sync server (Hocuspocus)** on Render, saving documents into Supabase Postgres | Aksh owns and can explain the whole path (WebSocket → Yjs merge → Postgres). Two deployments; free host sleeps when idle. |
| | Hosted sync (Liveblocks) | Fastest, one deployment, but the most impressive part becomes a vendor black box, with free-plan limits. |
| | Supabase Realtime as the Yjs channel | No extra server, but relies on a small, immature community library; risky to debug. |

Aksh picked the first, for what it teaches and shows.

## 5. How it's built (decided)

```
Browser (Next.js on Vercel)
  ├─ pages, auth, workspaces, comments, versions ──► Supabase (Auth, Postgres + RLS, Storage, Realtime)
  └─ live editing (Yjs over WebSocket) ──► Hocuspocus sync server (Render) ──► Postgres (file content)
```

- **Website:** Next.js (App Router, TypeScript), hosted on Vercel.
- **Auth:** Supabase Auth with Google and GitHub sign-in.
- **Database:** Supabase Postgres. **Row-Level Security on every table**: access rules live in the database itself, so even a hand-crafted request can't read another workspace.
- **Editors:** TipTap for documents, CodeMirror 6 for code, both bound to Yjs (`y-prosemirror` via TipTap's collaboration extension; `y-codemirror.next`).
- **Live sync:** Yjs documents, one per file, synced by a Hocuspocus server (Node, TypeScript) on Render.
  - On connect, the server **verifies the user's Supabase login token** and **checks membership and role** in the database. Non-members are refused. Viewers get a **read-only** connection (the server rejects their edits, not just the UI).
  - The server stores each file's Yjs state in Postgres (debounced: a few seconds after edits stop, and on the last person leaving), and loads it when the first person opens the file.
- **Comments:** stored in Postgres (RLS-protected), pushed live to everyone in the file with Supabase Realtime. Each comment's anchor is stored as **Yjs relative positions** (start and end), which keep pointing at the same text while others edit, plus the quoted text for when the anchor's text is deleted.
- **Versions:** stored in Postgres: name, author, time, the **plain-text rendering** (used for diffs) and the **Yjs state** (used for restore).
- **Diff:** computed in the browser with the `diff` (jsdiff) library, line by line.
- **Images in documents:** uploaded to a Supabase Storage bucket, with the path prefixed by workspace id, and readable only by that workspace's members.

### Data model (tables)

- `profiles` (user id, display name, avatar URL)
- `workspaces` (id, name, created_by, created_at)
- `memberships` (workspace, user, role: owner | editor | viewer); one owner per workspace
- `invites` (random token, workspace, role, created_by, expires_at, revoked_at)
- `files` (id, workspace, kind: doc | code, name, language for code, created_by, timestamps)
- `file_content` (file, Yjs state, updated_at); written only by the sync server
- `versions` (id, file, name, created_by, created_at, plain text, Yjs state, is_automatic)
- `comments` (id, file, thread root id or null, author, body, anchor start, anchor end, quoted text, resolved, timestamps)

## 6. Testing and "done when"

**Testing (decided):**
- Unit tests (Vitest): permissions logic, invite token rules, document-to-plain-text rendering, diff output.
- **Security tests:** a non-member, a viewer and an editor each try reads and writes they should and shouldn't be allowed, against the database rules **and** the sync server.
- **Two-person end-to-end test** (Playwright): two separate browser sessions, signed in as two users, open the same file; each types; both see both edits and each other's cursor; one comments, the other sees it; a version is saved and compared.
- CI on GitHub Actions runs all of it on every pull request.

**Done when:**
1. Two people on different computers edit the same document **and** the same code file at once, and nothing is lost.
2. Comments, versions, red/green comparison and restore work as described.
3. A non-member can't see anything in a workspace, proven by automated tests.
4. It's live on public URLs, with the README explaining the architecture, the CRDT idea in plain words, the limits, and "What I learned".

## 7. Left to the builder

- Exact page layout and visual design (clean, readable, dark/light following the system; Aksh is a web designer and will tune the look).
- Library versions, project folder layout (likely one repo with `web/` and `sync-server/`), and how tests reach a database (local Supabase via Docker if available on the machine, otherwise a separate free Supabase test project).
- Cursor colours, debounce timings, invite link format.
- Maximum file size and image size limits (pick sensible ones and state them in the README).

## 8. Calls settled after the builder review (Claude's calls, open to change)

- **Restore goes through the sync server and changes only what differs.** Merging an old Yjs state into the live document does nothing, because Yjs keeps everything already seen. So restore rebuilds the old content from the saved version and applies only the differences to the live document. Comments on text that didn't change stay attached. *Risk:* if minimal changes prove too hard for rich-text documents, comments on restored documents may come loose. That would be stated in the README as a known limit.
- **Losing access takes effect immediately.** When a member is removed or made a viewer, their open connections lose edit (or all) access right away, not at their next visit. The sync server re-checks membership and login-token expiry on an interval and when roles change.
- **Deleting a file** asks for confirmation, can't be undone, and closes open editing sessions for that file, so a pending save can't bring it back.
- **Invite links** can be used by several people until they expire or are revoked.
- **Comments:** authors can edit or delete their own; the owner can delete any; any member, viewers included, can resolve or reopen a thread.
- **Images** uploaded into documents are kept even if removed from the text, so restoring an old version still shows them.
- **Automated two-person test** signs in with seeded email-and-password test users, because Google and GitHub sign-in can't be automated in CI. Email-and-password sign-in exists only in test environments, never on the live site.
