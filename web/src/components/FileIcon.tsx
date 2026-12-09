export function FileIcon({ kind, className = "size-4 shrink-0" }: { kind: "doc" | "code"; className?: string }) {
  if (kind === "code") {
    return (
      <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
        <path d="M6 4 2 8l4 4M10 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path d="M4 1.5h5.5L13 5v9.5H4zM9.5 1.5V5H13" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M6 8.5h5M6 11h5" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
