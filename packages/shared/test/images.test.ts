import { expect, it } from "vitest";
import { MAX_IMAGE_BYTES, validateImage } from "../src";

it("limit is 5 MB", () => {
  expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
});

it("rejects images over 5 MB", () => {
  expect(() => validateImage({ size: MAX_IMAGE_BYTES + 1, type: "image/png" })).toThrow(
    "Images must be 5 MB or smaller",
  );
});

it("rejects SVG and other types", () => {
  expect(() => validateImage({ size: 10, type: "image/svg+xml" })).toThrow("Only PNG, JPEG, GIF or WebP images");
});

it("accepts an allowed image at exactly 5 MB", () => {
  expect(() => validateImage({ size: MAX_IMAGE_BYTES, type: "image/webp" })).not.toThrow();
});
