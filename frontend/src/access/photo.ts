/**
 * Photo selection for member registration (upload or webcam capture).
 *
 * Every photo is decoded and re-encoded to JPEG in the browser: this rejects files that are not real
 * images, applies the EXIF rotation, drops EXIF/GPS metadata and limits the size. The resulting JPEG is
 * exactly what the backend enrols. The default illustrated avatar is never turned into a photo.
 */

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ACCEPT_ATTR = ACCEPTED_TYPES.join(",");
export const MAX_INPUT_BYTES = 10 * 1024 * 1024; // what the user may pick
export const MAX_UPLOAD_BYTES = 5_000_000; // what the backend accepts after re-encoding
export const MAX_SIDE = 1280;
export const MIN_SIDE = 160;

export interface SelectedPhoto {
  blob: Blob; // JPEG sent to the backend
  url: string; // object URL for the preview
  width: number;
  height: number;
  source: "upload" | "webcam" | "scan";
  warning: string | null;
}

/** Fast checks on the picked file before decoding it. Returns an error message or null. */
export function checkFile(file: { type: string; size: number; name: string }): string | null {
  if (!(ACCEPTED_TYPES as readonly string[]).includes(file.type))
    return `"${file.name}" is not a supported image. Use a JPEG, PNG or WebP photo.`;
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_INPUT_BYTES) return `"${file.name}" is ${(file.size / 1048576).toFixed(1)} MB. Choose a photo under 10 MB.`;
  return null;
}

/** Scale (w, h) so the longer side is at most `max`. */
export function fitWithin(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * s), h: Math.round(h * s) };
}

export function sizeWarning(w: number, h: number): string | null {
  if (Math.min(w, h) < 320) return "This photo is small. Recognition works best with a clear photo at least 320 px on each side.";
  return null;
}

async function encode(source: CanvasImageSource, w: number, h: number): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot process images.");
  ctx.drawImage(source, 0, 0, w, h);
  for (const q of [0.92, 0.85, 0.75]) {
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", q));
    if (!blob) break;
    if (blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new Error("The photo could not be reduced below 5 MB.");
}

export async function photoFromFile(file: File): Promise<SelectedPhoto> {
  const err = checkFile(file);
  if (err) throw new Error(err);
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
  } catch {
    throw new Error(`"${file.name}" could not be opened as an image. It may be damaged.`);
  }
  try {
    if (Math.min(bmp.width, bmp.height) < MIN_SIDE) throw new Error(`This photo is only ${bmp.width} × ${bmp.height} px. Use a larger photo.`);
    const { w, h } = fitWithin(bmp.width, bmp.height);
    const blob = await encode(bmp, w, h);
    return { blob, url: URL.createObjectURL(blob), width: w, height: h, source: "upload", warning: sizeWarning(bmp.width, bmp.height) };
  } finally {
    bmp.close();
  }
}

export async function photoFromVideo(video: HTMLVideoElement): Promise<SelectedPhoto> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) throw new Error("The camera has not delivered a picture yet. Wait a moment and try again.");
  const { w, h } = fitWithin(vw, vh);
  const blob = await encode(video, w, h);
  return { blob, url: URL.createObjectURL(blob), width: w, height: h, source: "webcam", warning: sizeWarning(vw, vh) };
}

/** Scan frames: smaller than profile photos (5 of them go in one request). */
export const SCAN_FRAME_SIDE = 960;

/** One JPEG frame from the live video, for the guided face scan. */
export async function frameFromVideo(video: HTMLVideoElement, max = SCAN_FRAME_SIDE): Promise<Blob> {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) throw new Error("The camera has not delivered a picture yet.");
  const { w, h } = fitWithin(vw, vh, max);
  return encode(video, w, h);
}

/** Show a scan frame (the front view) like a selected photo. */
export function photoFromScan(blob: Blob, width: number, height: number): SelectedPhoto {
  return { blob, url: URL.createObjectURL(blob), width, height, source: "scan", warning: sizeWarning(width, height) };
}

export function releasePhoto(p: SelectedPhoto | null) {
  if (p) URL.revokeObjectURL(p.url);
}
