import { supabase } from "@/integrations/supabase/client";

/**
 * Photos are saved twice: the untouched original, and a web-sized copy (1200 px wide) that loads
 * about 10 times faster on a slow phone connection. Lists and cards show the web copy. The detail
 * page shows it at once, then swaps in the original when it has loaded. The original is never changed.
 */
export const WEB_WIDTH = 1200;
const WEB_QUALITY = 0.8;
/** A much smaller copy for house cards and lists (about 30 KB): loads fast even on a weak signal. */
export const CARD_WIDTH = 640;
const CARD_QUALITY = 0.72;
const ONE_YEAR = "31536000";

export const isWebVariant = (path: string) => /_(web|card)\.webp$/i.test(path);
export const webPathFor = (path: string) => `${path.replace(/\.[^./]+$/, "")}_web.webp`;
export const cardPathFor = (path: string) => `${path.replace(/\.[^./]+$/, "")}_card.webp`;

/** Returns null when the picture is already small (no copy needed) or the browser cannot make one. */
export async function makeWebBlob(src: Blob, width = WEB_WIDTH, quality = WEB_QUALITY): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(src, { imageOrientation: "from-image" } as ImageBitmapOptions);
    if (bmp.width <= width) { bmp.close?.(); return null; }
    const w = width;
    const h = Math.round((bmp.height * width) / bmp.width);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) { bmp.close?.(); return null; }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close?.();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", quality));
    // Older browsers answer with a PNG when they cannot write WebP. That would be bigger, so skip it.
    return blob && blob.type === "image/webp" ? blob : null;
  } catch {
    return null;
  }
}

/** Upload the web copy and the small card copy next to an original that was just uploaded. Never throws: the original is already safe. */
export async function uploadWebVariant(bucket: "hostel-media" | "hostel-photos", originalPath: string, file: Blob) {
  try {
    const blob = await makeWebBlob(file);
    if (blob) await supabase.storage.from(bucket).upload(webPathFor(originalPath), blob, { contentType: "image/webp", cacheControl: ONE_YEAR, upsert: true });
  } catch { /* the original still works */ }
  try {
    const small = await makeWebBlob(file, CARD_WIDTH, CARD_QUALITY);
    if (small) await supabase.storage.from(bucket).upload(cardPathFor(originalPath), small, { contentType: "image/webp", cacheControl: ONE_YEAR, upsert: true });
  } catch { /* cards fall back to the web copy */ }
}

export const ORIGINAL_CACHE_CONTROL = ONE_YEAR;

/**
 * Photos uploaded before this change have no web copy. When a landlord opens their dashboard, make
 * the missing copies in their own browser, a few at a time, once per visit.
 */
export async function backfillWebVariants(userId: string, photoKeys: string[]) {
  try {
    const flag = `unistay.webvariants.${userId}`;
    if (sessionStorage.getItem(flag)) return;
    sessionStorage.setItem(flag, "1");

    const mine = Array.from(new Set(photoKeys.filter((k) => k.startsWith(`${userId}/photos/`) && !isWebVariant(k))));
    if (!mine.length) return;
    const { data: existing } = await supabase.storage.from("hostel-media").list(`${userId}/photos`, { limit: 1000 });
    const have = new Set((existing ?? []).map((o) => `${userId}/photos/${o.name}`));
    const todo = mine.filter((k) => !have.has(webPathFor(k)) || !have.has(cardPathFor(k))).slice(0, 10);
    for (const key of todo) {
      const { data: blob } = await supabase.storage.from("hostel-media").download(key);
      if (!blob) continue;
      await uploadWebVariant("hostel-media", key, blob);
    }
  } catch { /* try again next visit */ }
}
