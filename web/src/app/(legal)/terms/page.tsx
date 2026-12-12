import Link from "next/link";

export const metadata = { title: "Terms of use · Groupy" };

export default function TermsPage() {
  return (
    <>
      <h1>Terms of use</h1>
      <p className="text-sm text-text-3">Last updated December 12, 2026</p>
      <p>
        Groupy is a free student project, made and run by one person: Aksh (<a href="https://github.com/aksh-me">aksh-me</a> on GitHub). By using it, you
        agree to these terms.
      </p>

      <h2>Your work stays yours</h2>
      <p>
        You own what you write and upload. You only let Groupy store it and show it to the people in your workspace, because that is how sharing works. The{" "}
        <Link href="/privacy">privacy page</Link> explains who can see what.
      </p>

      <h2>Please don&apos;t</h2>
      <ul>
        <li>upload anything illegal, or work you have no right to share</li>
        <li>use Groupy to harass anyone or to spread harmful software</li>
        <li>try to open workspaces you weren&apos;t invited to, or overload the servers</li>
      </ul>
      <p>Files and accounts that break these rules may be removed.</p>

      <h2>Keep your own copy</h2>
      <p>
        Groupy runs on free servers and comes with no guarantees. It can be slow, stop working or lose data, and it may change or shut down one day. Keep a
        copy of anything important, above all before a deadline. As far as the law allows, Aksh isn&apos;t responsible for lost work or other damage from
        using Groupy.
      </p>

      <h2>Changes and questions</h2>
      <p>
        If these terms change, the date at the top changes with them. Questions are welcome as{" "}
        <a href="https://github.com/aksh-me/groupy/issues">issues on GitHub</a>, which are public.
      </p>
    </>
  );
}
