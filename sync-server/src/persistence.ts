import type { SupabaseClient } from "@supabase/supabase-js";
import { TemporaryError } from "./auth";

/**
 * Reads a file's saved Yjs state. Throws on database errors on purpose: starting from an empty
 * document and saving it would wipe the real content, so it's safer to refuse the connection.
 */
export async function loadState(admin: SupabaseClient, fileId: string): Promise<Uint8Array | null> {
  const { data, error } = await admin.from("file_content").select("yjs_state").eq("file_id", fileId).maybeSingle();
  if (error) throw new TemporaryError(`Couldn't load file ${fileId}: ${error.message}`);
  return data ? new Uint8Array(Buffer.from(data.yjs_state as string, "base64")) : null;
}

const FOREIGN_KEY_VIOLATION = "23503";

/** Saves a file's whole Yjs state (as base64). A file deleted meanwhile is skipped, never recreated. */
export async function saveState(admin: SupabaseClient, fileId: string, state: Uint8Array): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await admin
    .from("file_content")
    .upsert({ file_id: fileId, yjs_state: Buffer.from(state).toString("base64"), updated_at: now });
  if (error?.code === FOREIGN_KEY_VIOLATION) {
    console.warn(`File ${fileId} was deleted while open; not saving.`);
    return;
  }
  if (error) throw new Error(`Couldn't save file ${fileId}: ${error.message}`);
  await admin.from("files").update({ updated_at: now }).eq("id", fileId);
}
