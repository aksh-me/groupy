import { safeNext } from "@/lib/safe-next";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Sign in · Groupy" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-semibold">Groupy</h1>
        <p className="text-neutral-500">Write documents and code together, live.</p>
      </div>
      <SignInForm
        next={safeNext(next)}
        initialError={error ? "Sign-in didn't finish. Please try again." : null}
        passwordLogin={process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN === "true"}
      />
    </main>
  );
}
