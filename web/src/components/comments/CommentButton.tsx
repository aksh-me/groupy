"use client";

type Props = { onClick: () => void; className?: string; style?: React.CSSProperties };

/** The small button that floats by a text selection and starts a comment on it. */
export function CommentButton({ onClick, className = "", style }: Props) {
  return (
    <button
      type="button"
      style={style}
      // Keep focus and the selection in the editor until the click lands.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md bg-ink px-3 text-[13px] font-semibold text-white shadow-[0_12px_32px_-12px_rgb(29_26_51/0.45)] hover:bg-ink-2 pointer-coarse:h-11 pointer-coarse:px-4 ${className}`}
    >
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
        <path
          d="M2.5 3.5h11v7.5H7l-3 2.5V11H2.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      </svg>
      Comment
    </button>
  );
}
