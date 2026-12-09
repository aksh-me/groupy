"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { btn, errorText, fieldLabel, input } from "@/components/ui";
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

  const provider = `${btn.secondary} h-11 w-full text-[15px]`;
  return (
    <div className="flex flex-col gap-3">
      <button className={provider} disabled={busy} onClick={() => withProvider("google")}>
        <GoogleIcon />
        Continue with Google
      </button>
      <button className={provider} disabled={busy} onClick={() => withProvider("github")}>
        <GitHubIcon />
        Continue with GitHub
      </button>

      {passwordLogin && (
        <form action={withPassword} className="mt-4 flex flex-col gap-3 border-t border-line pt-6">
          <p className="text-[13px] font-medium text-text-3">Test accounts only</p>
          <label className={fieldLabel}>
            Email
            <input name="email" type="email" required autoComplete="email" className={input} />
          </label>
          <label className={fieldLabel}>
            Password
            <input name="password" type="password" required autoComplete="current-password" className={input} />
          </label>
          <button className={`${btn.primary} mt-1`} disabled={busy}>
            Sign in with email
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" className="size-[18px]" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" className="size-[18px]" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.66 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0z"
      />
    </svg>
  );
}
