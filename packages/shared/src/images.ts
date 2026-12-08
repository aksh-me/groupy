export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// SVG is left out on purpose: it can contain scripts.
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export function validateImage(file: { size: number; type: string }): void {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    throw new Error("Only PNG, JPEG, GIF or WebP images");
  }
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Images must be 5 MB or smaller");
}
