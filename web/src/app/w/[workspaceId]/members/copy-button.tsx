"use client";

import { useState } from "react";
import { btn } from "@/components/ui";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className={`${btn.smallSecondary} w-16`}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
