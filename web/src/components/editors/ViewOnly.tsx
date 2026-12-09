export function ViewOnly() {
  return (
    <span className="flex items-center gap-2 text-[13px] text-text-3">
      <span className="inline-flex h-6 items-center rounded-xl bg-ground px-3 text-xs font-semibold text-text-2">View only</span>
      <span className="hidden sm:inline">You can read and see who&apos;s here.</span>
    </span>
  );
}
