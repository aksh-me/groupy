# Groupy

Live collaborative workspaces for student groups: documents and code files that several people edit at the same time, with named cursors, invite links and owner / editor / viewer roles.

**Live site:** https://groupy-beige.vercel.app (sign in with Google or GitHub; the sync server sleeps when idle, so the first file you open may take up to a minute to connect)

## How it's built

| Part | Tech | Hosted on |
|------|------|-----------|
| Web app (`web/`) | Next.js, React, TipTap (documents), CodeMirror (code) | Vercel |
| Sync server (`sync-server/`) | Node, Hocuspocus, Yjs | Render |
| Database, sign-in, image storage | Supabase (Postgres with Row-Level Security) | Supabase |
| Shared rules (`packages/shared/`) | TypeScript: roles, names, languages, image limits | — |

Every edit is a Yjs update sent through the sync server, which checks each connection's login and role. Viewers get a read-only connection, so the server ignores anything they send. When someone is removed or demoted, their open editors are cut off within seconds.

## Run it locally

You need Node 22+ and a Supabase project (free tier is fine).

1. Copy `.env.example` to `.env.test` in the project root and fill in your Supabase URL and keys.
2. Create `web/.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SYNC_URL=ws://127.0.0.1:1234` and `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true`.
3. Install and set up the database:

   ```bash
   npm install
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

4. Start the two servers, each in its own terminal:

   ```bash
   npm run dev -w sync-server
   npm run dev -w web
   ```

5. Open http://localhost:3000.

## Tests

```bash
npm test -w packages/shared   # shared rules
npm run test:rls              # database security rules (against your Supabase project)
npm test -w sync-server       # who may connect, saving, losing access
npm run e2e -w web            # browser tests: sign-in, workspaces, files, live editing
```
