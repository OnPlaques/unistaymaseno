import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { webPathFor, cardPathFor, isWebVariant } from "@/lib/photoVariants";

// Photos that have no small card copy yet (older ones): remember it so we only ask once per visit.
const noCard = new Set<string>();

type Bucket = "hostel-photos" | "hostel-media";
type ResolvedSource = { bucket: Bucket; path: string };

export function resolveSource(input: string): ResolvedSource {
  // Admin uploads: full public URL for hostel-photos
  const pub = input.match(/\/object\/(?:public|sign)\/hostel-photos\/([^?]+)/);
  if (pub) return { bucket: "hostel-photos", path: decodeURIComponent(pub[1]) };

  // Landlord uploads (or explicit hostel-media URL)
  const media = input.match(/\/object\/(?:public|sign)\/hostel-media\/([^?]+)/);
  if (media) return { bucket: "hostel-media", path: decodeURIComponent(media[1]) };

  // Raw storage key. Prefix hints:
  if (input.startsWith("hostel-media/")) {
    return { bucket: "hostel-media", path: input.slice("hostel-media/".length) };
  }
  if (input.startsWith("hostel-photos/")) {
    return { bucket: "hostel-photos", path: input.slice("hostel-photos/".length) };
  }
  // Landlord onboarding stores keys like `<uid>/photos/<ts>.ext` in the (private) hostel-media bucket.
  if (/\/(photos|videos)\//.test(input)) {
    return { bucket: "hostel-media", path: input };
  }
  // Fallback: assume legacy hostel-photos
  return { bucket: "hostel-photos", path: input };
}

// Sync resolver — only returns a URL when the underlying bucket is public.
// For private buckets (hostel-media) callers must use <HostelPhoto/> which signs the URL.
export function getHostelPhotoUrl(src?: string | null): string | null {
  if (!src) return null;
  const { bucket, path } = resolveSource(src);
  if (bucket === "hostel-media") return null;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/* ---------- Signed links: one request for a whole page of photos, remembered between visits ---------- */

const SIGN_SECONDS = 24 * 60 * 60;       // how long a link works
const SIGN_KEEP_MS = 20 * 60 * 60 * 1000; // reuse it for 20 hours, so the browser can keep the picture too
const STORE_KEY = "unistay.signed.v1";

type Entry = { url: string; at: number };
const signed = new Map<string, Entry>();
const missing = new Set<string>(); // files that do not exist (for example, no web copy yet)

try {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw) {
    const now = Date.now();
    for (const [k, v] of Object.entries(JSON.parse(raw) as Record<string, Entry>)) {
      if (v && now - v.at < SIGN_KEEP_MS) signed.set(k, v);
    }
  }
} catch { /* storage unavailable */ }

let saveTimer: ReturnType<typeof setTimeout> | null = null;
const persist = () => {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(Object.fromEntries(signed))); } catch { /* full or blocked */ }
  }, 500);
};

const fresh = (key: string) => {
  const e = signed.get(key);
  return e && Date.now() - e.at < SIGN_KEEP_MS ? e.url : null;
};

const queue = new Map<string, Array<(url: string | null) => void>>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

const flush = async () => {
  flushTimer = null;
  const batch = new Map(queue);
  queue.clear();
  const byBucket = new Map<Bucket, string[]>();
  for (const key of batch.keys()) {
    const i = key.indexOf("/");
    const bucket = key.slice(0, i) as Bucket;
    (byBucket.get(bucket) ?? byBucket.set(bucket, []).get(bucket)!).push(key.slice(i + 1));
  }
  await Promise.all(Array.from(byBucket.entries()).map(async ([bucket, paths]) => {
    const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, SIGN_SECONDS);
    const byPath = new Map((data ?? []).map((d) => [d.path ?? "", d]));
    for (const path of paths) {
      const key = `${bucket}/${path}`;
      const hit = byPath.get(path);
      const url = hit && !hit.error && hit.signedUrl ? hit.signedUrl : null;
      if (url) signed.set(key, { url, at: Date.now() });
      else if (hit) missing.add(key);
      batch.get(key)?.forEach((cb) => cb(url));
    }
  }));
  persist();
};

/** Ask for a private photo link. Requests made in the same moment go out together as one. */
function signLink(bucket: Bucket, path: string): Promise<string | null> {
  const key = `${bucket}/${path}`;
  const hit = fresh(key);
  if (hit) return Promise.resolve(hit);
  if (missing.has(key)) return Promise.resolve(null);
  return new Promise((resolve) => {
    (queue.get(key) ?? queue.set(key, []).get(key)!).push(resolve);
    if (!flushTimer) flushTimer = setTimeout(flush, 20);
  });
}

const publicUrl = (bucket: Bucket, path: string) => supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;

const linkFor = (bucket: Bucket, path: string) =>
  bucket === "hostel-photos" ? Promise.resolve(publicUrl(bucket, path)) : signLink(bucket, path);

/** The link if we already have it, with no waiting. */
const peek = (bucket: Bucket, path: string) =>
  bucket === "hostel-photos" ? publicUrl(bucket, path) : fresh(`${bucket}/${path}`);

// On a very slow or data-saving connection, stay on the web copy instead of downloading the original.
const keepSmall = () => {
  const c = (navigator as any).connection;
  return !!c && (c.saveData || /(^|-)2g$/.test(c.effectiveType ?? ""));
};

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string | null;
  /**
   * card: the small copy for house cards (falls back to the web copy, then the original).
   * web: the fast web-sized copy (default, for lists).
   * full: the untouched original (for admin review).
   * progressive: show the web copy at once, then swap in the original when it has loaded.
   */
  variant?: "card" | "web" | "full" | "progressive";
}

export function HostelPhoto({ src, alt = "", loading = "lazy", decoding = "async", variant = "web", onError, ...rest }: Props) {
  const src0 = src ? resolveSource(src) : null;
  const webPath = src0 ? webPathFor(src0.path) : null;
  const isWebAlready = !!src0 && src0.path === webPath;
  const cardPath = src0 ? cardPathFor(src0.path) : null;
  const wantsCard = (): boolean => !!src0 && variant === "card" && !isWebVariant(src0.path) && !noCard.has(`${src0.bucket}/${src0.path}`);
  const stage = useRef<"card" | "web">("web");

  const [url, setUrl] = useState<string | null>(() => {
    if (!src0) return null;
    if (variant === "full" || isWebAlready) return peek(src0.bucket, src0.path);
    if (wantsCard()) { const c = peek(src0.bucket, cardPath!); if (c) { stage.current = "card"; return c; } }
    return peek(src0.bucket, webPath!) ?? null;
  });
  const [triedOriginal, setTriedOriginal] = useState(false);
  const [shown, setShown] = useState(false);
  const [tries, setTries] = useState(0);        // network retries after a failed load
  const [failed, setFailed] = useState(false);   // gave up: show a tap-to-retry tile
  const imgRef = useRef<HTMLImageElement>(null);
  // Fade the picture in when it arrives, so slow connections do not make it pop in.
  useEffect(() => { setShown(!!imgRef.current?.complete && !!url); }, [url]);
  useEffect(() => { setTries(0); setFailed(false); }, [src]);

  useEffect(() => {
    let cancelled = false;
    setTriedOriginal(false);
    if (!src0 || !webPath) { setUrl(null); return; }
    const { bucket, path } = src0;
    const set = (u: string | null) => { if (!cancelled) setUrl(u); };

    (async () => {
      if (wantsCard()) { stage.current = "card"; set(await linkFor(bucket, cardPath!)); return; }
      stage.current = "web";
      if (variant === "full" || isWebAlready) { set(await linkFor(bucket, path)); return; }
      const web = await linkFor(bucket, webPath);
      if (web) {
        set(web);
        if (variant === "progressive" && !keepSmall()) {
          const original = await linkFor(bucket, path);
          if (original && !cancelled) {
            const img = new Image();
            img.decoding = "async";
            img.onload = () => set(original);
            img.src = original;
          }
        }
        return;
      }
      // No web copy yet (older photo): use the original.
      set(await linkFor(bucket, path));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, variant]);

  if (failed) {
    return (
      <button type="button" aria-label={`${alt || "Photo"}: tap to retry`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setFailed(false); setTries(0); setShown(false); }}
        className="flex h-full w-full items-center justify-center bg-muted text-xs font-medium text-muted-foreground">
        Tap to reload photo
      </button>
    );
  }
  if (!url) return <div className="h-full w-full animate-pulse bg-muted" aria-label={alt} />;
  const { className, ...others } = rest;
  return (
    <img
      ref={imgRef}
      src={tries ? `${url}${url.includes("?") ? "&" : "?"}r=${tries}` : url}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onLoad={() => setShown(true)}
      className={`${className ?? ""} transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`}
      onError={(e) => {
        // No small card copy for this older photo: use the web copy instead (and do not ask again).
        if (src0 && stage.current === "card") {
          stage.current = "web";
          noCard.add(`${src0.bucket}/${src0.path}`);
          linkFor(src0.bucket, webPath!).then(setUrl);
          return;
        }
        // A public-bucket web copy that does not exist: fall back to the original once.
        if (src0 && !triedOriginal && variant !== "full" && url !== publicUrl(src0.bucket, src0.path)) {
          setTriedOriginal(true);
          linkFor(src0.bucket, src0.path).then(setUrl);
        } else if (tries < 2) {
          // Weak signal: try again a little later before giving up.
          const n = tries + 1;
          window.setTimeout(() => setTries(n), 2000 * n);
        } else {
          setFailed(true);
        }
        onError?.(e);
      }}
      {...others}
    />
  );
}
