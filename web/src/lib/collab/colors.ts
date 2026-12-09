// Teammates' chat colours. Bright, read with ink text on them, and never violet: violet is "you".
const COLORS = ["#ff6b5b", "#18a999", "#f2b134", "#3fa7f5", "#ff7eb6", "#8cc63f", "#ff9446"];

const light = (color: string) => ({ color, colorLight: `${color}33` });

/**
 * A member's chat colour, by when they joined the workspace (`memberIds` in join order),
 * so up to seven people never share one. Someone not in the list falls back to a hash of their id.
 */
export function userColor(userId: string, memberIds: string[] = []): { color: string; colorLight: string } {
  const index = memberIds.indexOf(userId);
  if (index >= 0) return light(COLORS[index % COLORS.length]!);
  let hash = 0;
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return light(COLORS[hash % COLORS.length]!);
}

export const YOU_COLOR = "#7c5cff";
/** on-ink-2: people who have left the workspace. */
export const FORMER_COLOR = "#a7a2cf";

/** A comment author's colour as you see it: violet for you, grey for former members, else their chat colour. */
export function authorColor(authorId: string | null, meId: string, memberIds: string[]): string {
  if (authorId === meId) return YOU_COLOR;
  if (!authorId || !memberIds.includes(authorId)) return FORMER_COLOR;
  return userColor(authorId, memberIds).color;
}

/** Up to two initials: "Maya Chen" → "MC". */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0]?.toUpperCase() ?? "")
    .join("");
}
