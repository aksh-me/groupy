"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Props = { next: string; initialError: string | null; passwordLogin: boolean };

export function SignInForm({ next, initialError, passwordLogin }: Props) {
  const router = useRouter();
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  async function withProvider(provider: "google" | "github") {
    setBusy(true);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await createClient().auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  async function withPassword(form: FormData) {
    setBusy(true);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  const button = "rounded-md border border-neutral-300 px-4 py-2 font-medium hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-900";
  return (
    <div className="flex flex-col gap-3">
      <button className={button} disabled={busy} onClick={() => withProvider("google")}>Continue with Google</button>
      <button className={button} disabled={busy} onClick={() => withProvider("github")}>Continue with GitHub</button>

      {passwordLogin && (
        <form action={withPassword} className="mt-4 flex flex-col gap-2 border-t border-neutral-200 pt-4 dark:border-neutral-800">
          <p className="text-sm text-neutral-500">Test accounts only</p>
          <label className="flex flex-col text-sm">Email<input name="email" type="email" required className="rounded border px-2 py-1" /></label>
          <label className="flex flex-col text-sm">Password<input name="password" type="password" required className="rounded border px-2 py-1" /></label>
          <button className={button} disabled={busy}>Sign in with email</button>
        </form>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
