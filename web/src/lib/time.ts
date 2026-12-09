/** "now", "2m", "3h", "5d", then "Dec 9": short times for tight, right-aligned columns. */
export function ago(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h`;
  if (minutes < 60 * 24 * 30) return `${Math.round(minutes / 1440)}d`;
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}
