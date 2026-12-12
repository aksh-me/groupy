import Link from "next/link";
import { Logo } from "@/components/Logo";
import { DeliveredChecks } from "@/components/editors/Receipt";
import { safeNext } from "@/lib/safe-next";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Sign in · Groupy" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="on-ink flex flex-col bg-ink px-6 py-6 text-on-ink sm:px-10 lg:py-10">
        <Logo />
        <div className="flex flex-1 flex-col justify-center gap-8 py-10 lg:py-0">
          <p className="max-w-[18ch] text-[clamp(2rem,4vw,3.25rem)] leading-[1.08] font-bold tracking-[-0.025em] text-balance">
            Write documents and code together, live.
          </p>
          <Example />
        </div>
      </section>

      <main className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="flex w-full max-w-sm flex-col gap-8">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold tracking-[-0.015em]">Sign in to Groupy</h1>
            <p className="text-text-2">Use the account you&apos;ll share files with. Your group sees your name next to your cursor.</p>
          </div>
          <SignInForm
            next={safeNext(next)}
            initialError={error ? "Sign-in didn't finish. Please try again." : null}
            passwordLogin={process.env.NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN === "true"}
          />
          <p className="text-[13px] text-text-3">
            By signing in you agree to the{" "}
            <Link href="/terms" className="rounded-sm font-medium text-text-2 underline underline-offset-2 hover:text-text">
              Terms
            </Link>
            . What Groupy keeps about you is on the{" "}
            <Link href="/privacy" className="rounded-sm font-medium text-text-2 underline underline-offset-2 hover:text-text">
              Privacy
            </Link>{" "}
            page.
          </p>
        </div>
      </main>
    </div>
  );
}

/** A still illustration of the product at work: two teammates' cursors and the delivery receipt. */
function Example() {
  return (
    <figure aria-hidden="true" className="hidden max-w-lg select-none sm:block">
      <div className="rounded-lg bg-white p-6 text-[15px] leading-10 text-[#2b2842] shadow-[0_24px_48px_-24px_rgb(0_0_0/0.6)]">
        <p className="mb-1 text-lg leading-7 font-bold text-text">2. Method</p>
        <p>
          We surveyed 120 students across the three dining halls over two weeks.{" "}
          <span className="bg-[#ff6b5b33]">Each respondent answered at the tray return</span>
          <Caret name="Maya" color="#ff6b5b" />, which kept recall error low. Sampling covered breakfast, lunch and
          <Caret name="Jordan" color="#18a999" /> dinner.
        </p>
      </div>
      <figcaption className="mt-4 flex items-center gap-2 text-[13px] font-medium text-on-ink">
        <span className="inline-flex h-7 items-center gap-2 rounded-xl bg-ink-2 px-3">
          <DeliveredChecks delivered />
          Delivered · Maya and Jordan are here
        </span>
        <span className="text-on-ink-2">Example</span>
      </figcaption>
    </figure>
  );
}

function Caret({ name, color }: { name: string; color: string }) {
  return (
    <span className="relative inline-block h-5 w-0 border-l-2 align-[-4px]" style={{ borderColor: color }}>
      <span
        className="absolute bottom-full -left-0.5 rounded-t-md rounded-br-md px-1.5 text-[11px] leading-4 font-semibold whitespace-nowrap text-ink"
        style={{ background: color }}
      >
        {name}
      </span>
    </span>
  );
}
