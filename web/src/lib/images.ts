import { validateImage } from "@groupy/shared";
import { createClient } from "@/lib/supabase/client";

const EXTENSION: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp" };

/**
 * Checks and uploads an image into the workspace's private folder, and returns the address to put in
 * the document. That address goes through our own /images route, which only serves members.
 */
export async function uploadImage(workspaceId: string, file: File): Promise<string> {
  validateImage(file);
  const path = `${workspaceId}/${crypto.randomUUID()}.${EXTENSION[file.type]}`;
  const { error } = await createClient().storage.from("images").upload(path, file, { contentType: file.type });
  if (error) throw new Error("Couldn't upload the image. Please try again.");
  return `/images/${path}`;
}
