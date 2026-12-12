import Link from "next/link";
import { Logo } from "@/components/Logo";

/** Privacy and terms: one white sheet to read, open to everyone, signed in or not. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="on-ink flex h-14 shrink-0 items-center bg-ink px-4 text-on-ink sm:px-6">
        <Link href="/" aria-label="Groupy home" className="rounded-md">
          <Logo />
        </Link>
      </header>
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-14">
        <article
          className={
            "mx-auto flex max-w-[760px] flex-col gap-4 rounded border border-line bg-white px-5 py-8 leading-[1.65] text-[#2b2842] sm:px-14 sm:py-12 " +
            "*:max-w-[65ch] [&_a]:rounded-sm [&_a]:font-medium [&_a]:text-you-hover [&_a]:underline [&_a]:underline-offset-2 " +
            "[&_h1]:text-[1.75rem] [&_h1]:leading-tight [&_h1]:font-bold [&_h1]:tracking-[-0.02em] [&_h1]:text-text " +
            "[&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-text [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5"
          }
        >
          {children}
        </article>
      </main>
    </>
  );
}
