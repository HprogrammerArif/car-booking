/** Photo uploads from the browser: allowed types, size cap, and cleaning before upload. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;

/**
 * Redraws a photo on a canvas, at most `maxSide` px on its longest side, and
 * encodes it again. Redrawing drops all metadata (EXIF), including the GPS
 * position phones store in every photo, and turns the photo upright.
 * Null if this browser can't read the file (e.g. HEIC outside Safari).
 */
async function redraw(file: File, maxSide: number, type: "image/webp" | "image/jpeg", quality: number): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, quality));
    return blob && blob.type === type ? blob : null;
  } catch {
    return null;
  }
}

const renamed = (file: File, ext: string) => file.name.replace(/\.\w+$/, "") + ext;

/**
 * Shrinks a photo in the browser before upload: at most 1600 px on its longest
 * side, WebP, without its metadata (so a car photo never carries the owner's
 * location). Falls back to the original if the browser can't.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  const blob = await redraw(file, 1600, "image/webp", 0.85);
  // Even when it isn't smaller, the redrawn copy is the one without location data.
  if (!blob || blob.size > PHOTO_MAX_BYTES) return file;
  return new File([blob], renamed(file, ".webp"), { type: "image/webp" });
}

/**
 * Prepares a photo of an identity document (licence, insurance card, selfie):
 * removes its metadata and GPS position, turns it upright, caps it at 2400 px
 * (still sharp enough to read), and saves it as JPEG. That also converts iPhone
 * HEIC photos in Safari, which most browsers (and so the admin reviewing them)
 * can't display. PDFs, and images this browser can't read, are kept as they are.
 */
export async function cleanDocumentPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const blob = await redraw(file, 2400, "image/jpeg", 0.9);
  return blob ? new File([blob], renamed(file, ".jpg"), { type: "image/jpeg" }) : file;
}
