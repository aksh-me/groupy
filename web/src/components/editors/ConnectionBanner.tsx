import type { CollabStatus } from "@/lib/collab/useCollab";

// Floats over the bottom of the page so the document never jumps when the connection comes and goes.
const toast =
  "fixed bottom-4 left-1/2 z-30 flex w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 items-start gap-2 rounded-lg px-4 py-3 text-sm font-medium shadow-[0_12px_32px_-12px_rgb(29_26_51/0.45)]";

export function ConnectionBanner({ status, denied, readOnly }: { status: CollabStatus; denied: boolean; readOnly: boolean }) {
  if (denied) {
    return (
      <p role="status" data-testid="connection-banner" className={`${toast} bg-danger-soft text-danger`}>
        You no longer have access to this file. Reload the page to check again.
      </p>
    );
  }
  if (status === "connected") return null;
  return (
    <p role="status" data-testid="connection-banner" className={`${toast} bg-warn-soft text-warn-text`}>
      <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 animate-pulse rounded-full bg-[#f2b134] motion-reduce:animate-none" />
      <span>
        Connecting… the server may be waking up (up to a minute).{" "}
        {readOnly ? "The file will update once it's back." : "You can keep typing; your changes will sync."}
      </span>
    </p>
  );
}
