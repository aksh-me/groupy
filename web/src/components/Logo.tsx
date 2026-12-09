/**
 * Groupy's mark: two chat bubbles (teammates) overlapping, and the overlap, in violet, is you.
 * Overlap path = bubble A's bottom-right corner (r5 around 13,9) meeting bubble B's top-left corner (r5 around 15,13).
 */
export function LogoMark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 27" className={className} aria-hidden="true">
      <path d="M5 0h8a5 5 0 0 1 5 5v4a5 5 0 0 1-5 5H8l-5.5 4.5L3.6 13.6A5 5 0 0 1 0 9V5a5 5 0 0 1 5-5z" fill="#ff6b5b" />
      <path d="M15 8h8a5 5 0 0 1 5 5v4a5 5 0 0 1-3.6 4.6l1.1 4.9L20 22h-5a5 5 0 0 1-5-5v-4a5 5 0 0 1 5-5z" fill="#18a999" />
      <path d="M15 8h3v1a5 5 0 0 1-5 5h-3v-1a5 5 0 0 1 5-5z" fill="#7c5cff" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-xl font-bold tracking-[-0.01em] ${className}`}>
      <LogoMark />
      Groupy
    </span>
  );
}
