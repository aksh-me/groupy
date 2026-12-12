import Link from "next/link";

export const metadata = { title: "Privacy · Groupy" };

// Keep this true: when Groupy starts or stops storing something, this page changes in the same pull request.
export default function PrivacyPage() {
  return (
    <>
      <h1>Privacy</h1>
      <p className="text-sm text-text-3">Last updated December 12, 2026</p>
      <p>
        Groupy is a free student project, made and run by one person: Aksh (<a href="https://github.com/aksh-me">aksh-me</a> on GitHub). This page says
        what Groupy keeps about you, who can see it, and how to get it removed.
      </p>

      <h2>What Groupy keeps</h2>
      <ul>
        <li>
          <strong>From Google or GitHub, when you sign in:</strong> your name, email address, account ID and a link to your profile picture, plus your
          username from GitHub. Groupy never sees your password, and asks for no access to your Gmail, Drive or repositories.
        </li>
        <li>
          <strong>What you make:</strong> workspaces, files, pictures, comments and saved versions, with your name on the comments and versions.
        </li>
        <li>
          <strong>Technical records:</strong> when you signed in, and your IP address and browser type. The companies that host Groupy also keep their
          own logs of visits.
        </li>
        <li>
          <strong>Cookies:</strong> only the ones that keep you signed in. Groupy has no ads and no tracking.
        </li>
      </ul>

      <h2>What it&apos;s used for</h2>
      <p>
        To sign you in, to show your group who wrote what, and to keep Groupy working. Your Google and GitHub details are used for nothing else. Nothing is
        sold, used for advertising or used to train AI.
      </p>

      <h2>Who can see it</h2>
      <ul>
        <li>
          <strong>People in your workspaces</strong> see your name, when you have a file open, and everything in that workspace. Anyone with a working
          invite link can join it.
        </li>
        <li>
          <strong>Aksh</strong>, who runs the database, could open what is stored there, and does so only to fix a problem or answer a request from you.
        </li>
        <li>
          <strong>The companies that run Groupy&apos;s servers</strong> store and carry the data: <a href="https://supabase.com/privacy">Supabase</a>{" "}
          (accounts, files and pictures), <a href="https://render.com/privacy">Render</a> (live editing, in the United States) and{" "}
          <a href="https://vercel.com/legal/privacy-policy">Vercel</a> (the website).
        </li>
      </ul>

      <h2>How long it&apos;s kept, and how to delete it</h2>
      <ul>
        <li>Everything is kept until someone deletes it.</li>
        <li>Deleting a file also deletes its comments and versions. Deleting a workspace deletes every file in it.</li>
        <li>Pictures stay in storage even after their file or workspace is deleted. Ask, and they will be removed.</li>
        <li>
          To delete your account, ask. Comments and versions you made in shared workspaces stay for your group, with your name on them, unless you ask for
          your name to be removed too.
        </li>
      </ul>

      <h2>Questions and requests</h2>
      <p>
        <a href="https://github.com/aksh-me/groupy/issues">Open an issue on GitHub</a>. Issues are public, so leave out anything private: just say you have
        a privacy request. If this page changes, the date at the top changes with it.
      </p>
      <p>
        See also the <Link href="/terms">terms of use</Link>.
      </p>
    </>
  );
}
