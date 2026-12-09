import type { CollabStatus } from "@/lib/collab/useCollab";

export function ConnectionBanner({ status, denied }: { status: CollabStatus; denied: boolean }) {
  if (denied) {
    return (
      <p role="status" data-testid="connection-banner" className="rounded bg-red-50 px-3 py-2 text-sm text-red-800">
        You no longer have access to this file. Reload the page to check again.
      </p>
    );
  }
  if (status === "connected") return null;
  return (
    <p role="status" data-testid="connection-banner" className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
      Connecting… the server may be waking up (up to a minute). You can keep typing; your changes will sync.
    </p>
  );
}
