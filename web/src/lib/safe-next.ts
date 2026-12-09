/** Only allow redirects to our own pages ("/x"), never to another site ("//evil.com" or "https://…"). */
export function safeNext(next: string | null | undefined, fallback = "/workspaces"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
