import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type ResolvedSource = { bucket: "hostel-photos" | "hostel-media"; path: string };

function resolveSource(input: string): ResolvedSource {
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

// Signed URLs are cached for 50 minutes so remounting a card never re-signs (no flash, no extra requests).
const signedCache = new Map<string, { url: string; at: number }>();
const SIGN_TTL = 50 * 60 * 1000;
const cachedSigned = (key: string) => {
  const c = signedCache.get(key);
  return c && Date.now() - c.at < SIGN_TTL ? c.url : null;
};

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string | null;
}

export function HostelPhoto({ src, alt = "", loading = "lazy", decoding = "async", ...rest }: Props) {
  const [url, setUrl] = useState<string | null>(() => {
    if (!src) return null;
    const { bucket, path } = resolveSource(src);
    if (bucket === "hostel-media") return cachedSigned(`${bucket}/${path}`);
    return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  });

  useEffect(() => {
    let cancelled = false;
    if (!src) { setUrl(null); return; }
    const { bucket, path } = resolveSource(src);
    if (bucket === "hostel-photos") {
      setUrl(supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl);
      return;
    }
    // Private bucket — sign for 1 hour (cached)
    const key = `${bucket}/${path}`;
    const hit = cachedSigned(key);
    if (hit) { setUrl(hit); return; }
    supabase.storage.from(bucket).createSignedUrl(path, 60 * 60).then(({ data }) => {
      if (data?.signedUrl) signedCache.set(key, { url: data.signedUrl, at: Date.now() });
      if (!cancelled) setUrl(data?.signedUrl ?? null);
    });
    return () => { cancelled = true; };
  }, [src]);

  if (!url) return <div className="h-full w-full bg-muted" aria-label={alt} />;
  return <img src={url} alt={alt} loading={loading} decoding={decoding} {...rest} />;
}
