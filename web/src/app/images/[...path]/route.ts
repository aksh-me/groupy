import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Images live in a private bucket. A document stores /images/<workspace>/<file>; this route asks
 * Supabase (as the signed-in user, so its rules apply) for a short-lived link and redirects to it.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const supabase = await createClient();
  const { data } = await supabase.storage.from("images").createSignedUrl(path.join("/"), 60 * 60);
  if (!data) return new NextResponse("Not found", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
