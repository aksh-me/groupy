import { Header } from "@/components/Header";

export const metadata = { title: "Your workspaces · Groupy" };

export default function WorkspacesPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl p-6">
        <h1 className="text-2xl font-semibold">Your workspaces</h1>
      </main>
    </>
  );
}
