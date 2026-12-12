# 💬 Groupy

![CI](https://github.com/aksh-me/groupy/actions/workflows/ci.yml/badge.svg)

Live workspaces for student groups. Write documents and code **together, at the same time**, comment on each other's work, and go back to any saved version **without losing the current text**.

**Live site:** https://groupy-beige.vercel.app (sign in with Google or GitHub)

> The free sync server sleeps when nobody is using it, so the first file you open can take up to a minute to connect.

![A project report open in Groupy: two people are in it, one sentence is highlighted, and its comment thread is beside it](docs/images/document.png)

## Why I built it

Group projects usually end up spread across a shared document, a chat, and code files sent back and forth. The report and the code live in different places, and nobody is sure which copy is the latest.

Groupy puts both in one workspace. I also wanted to understand how live editing really works: how can two people type in the same sentence, even while one of them is offline, and still end up with the same text?

## Features

- **Edit together:** documents (headings, lists, code blocks, images) and code files with highlighting for 10 languages. You see each teammate's named cursor.
- **Roles:** owner, editor and viewer. Invite people with a link. If someone is removed, their open files are cut off within seconds.
- **Comments:** select text in a document or code, start a thread, reply, resolve. Viewers can comment too.
- **Versions:** save the file under a name, compare any two versions line by line, and restore an old one.
- **Works through bad Wi-Fi:** keep typing while disconnected, and your changes sync when you're back.

![Comparing a saved draft with the current text: removed lines in red, added lines in green, with the changed words marked](docs/images/comparison.png)

## How it works

```mermaid
flowchart LR
  A["Your browser<br/>Next.js · TipTap · CodeMirror"] <-->|"live edits (WebSocket)"| S["Sync server<br/>Hocuspocus · Yjs"]
  B["Teammate's browser"] <-->|"live edits"| S
  S -->|"checks role, saves the file"| D[("Supabase<br/>Postgres")]
  A -->|"sign-in, files, images,<br/>comments, versions"| D
```

**Live editing.** The usual way to save a shared file, "last save wins", loses work. Groupy uses a **CRDT** (a conflict-free replicated data type), from the Yjs library. Every character gets its own permanent ID, and an edit says "insert this after *that character*" instead of "insert this at position 120". Edits can then arrive in any order, even hours late, and everyone's copy still ends up the same.

**Who can do what.** The browser can't be trusted to enforce roles, so the rules live on the servers. Postgres checks every read and write with Row-Level Security. The sync server checks each connection's login and role, and ignores anything a viewer's connection tries to change.

| Part | Tech | Hosted on |
|------|------|-----------|
| Web app (`web/`) | Next.js, React, TipTap (documents), CodeMirror (code) | Vercel |
| Sync server (`sync-server/`) | Node, Hocuspocus, Yjs | Render |
| Database, sign-in, image storage (`supabase/`) | Supabase (Postgres with Row-Level Security) | Supabase |
| Shared rules (`packages/shared/`) | TypeScript: roles, names, limits, comparing text | used by both |

### How comments stay attached

A comment can't just remember "characters 40 to 60", because one new sentence above it would move it to the wrong place. It remembers the permanent IDs of the characters it starts and ends at. Whatever is typed around them, the highlight stays on the same words. If those words are deleted, the thread stays and says "text was deleted".

### How restore never loses work

1. Groupy first saves the current text as an automatic version, named `Before restoring "Draft 1"`.
2. It checks that nobody typed while that copy was being saved. If someone did, it stops and asks you to try again.
3. It changes only the paragraphs or lines that differ, in one step. Comments on unchanged text stay attached, and teammates see the change arrive like typing.

If step 1 fails, nothing is restored. Saved versions can't be edited or deleted, not even by the owner, so the history can be trusted.

## Limits

- The free sync server sleeps when idle; waking it takes up to a minute.
- A version holds up to 1 MB of text and 2 MB of document data. Images don't count: versions link to them.
- The comparison shows text changes, not formatting, links or an image swapped for one with the same name. Past 100,000 characters of rewritten text it stops marking the changed words and only colours the lines.
- A restore keeps comments on text it doesn't touch. A comment on text it changes or removes can lose its place.
- If a teammate is offline while you restore, the safety copy can't include what they haven't sent yet. Anything they typed in a paragraph the restore removes is lost.
- Pressing Backspace at the start of a commented paragraph joins it to the one above, and its comment can then say "text was deleted" although the words are still there.
- Versions can't be renamed or deleted yet. That includes the safety copy a restore leaves behind when it stops because someone was typing.
- Uploaded images stay in storage after their file or workspace is deleted.

## Run it locally

You need Node 22+ and a Supabase project (the free tier is fine).

1. Copy `.env.example` to `.env.test` in the project root and fill in your Supabase URL and keys.
2. Create `web/.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SYNC_URL=ws://127.0.0.1:1234` and `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true`.
3. Install and set up the database:

   ```bash
   npm install
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote
   ```

4. Start the two servers, each in its own terminal:

   ```bash
   npm run dev -w sync-server
   npm run dev -w web
   ```

5. Open http://localhost:3000.

## Tests

```bash
npm test -w packages/shared   # shared rules, comparing text
npm run test:rls              # database security rules (against your Supabase project)
npm test -w sync-server       # who may connect, saving, losing access
npm run e2e -w web            # real browsers: two people editing, commenting, restoring
```

All four run on every pull request. The browser tests open two people at once and cover the awkward moments: the sync server going down mid-edit, a teammate typing during a restore, two people resolving and deleting the same thread.

## Tech stack

TypeScript · Next.js · React · Tailwind CSS · Yjs · Hocuspocus · TipTap · CodeMirror · Supabase (Postgres) · Vitest · Playwright · GitHub Actions

## What I learned

- **Live editing is a data problem, not a speed problem.** Sending every keystroke quickly is the easy part. The hard part is what to do when two edits happen at once, and giving every character its own ID solves that.
- **Hiding a button isn't security.** Viewers don't see a Restore button, but what really stops them is the database refusing the write. The security rules have their own tests, which try to break in as an outsider.
- **"Undo" features need their own safety net.** Restoring an old version replaces everyone's current text. Saving that text first, and refusing to continue if someone is still typing, took more thought than the restore itself.
- **Automated tests catch what clicking around doesn't.** One test showed that a "nothing was restored" message vanished as soon as a teammate changed anything, because the list refresh cleared it. I would never have noticed that by hand.

## Built with AI assistance

I built this with Claude as a coding assistant. I chose the problem, the features and the design direction, and approved each design and plan before any code was written. Each part was built test-first and merged through its own pull request with automated checks.
