import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Extracts the storage object path from either a stored public URL or a raw path
function toObjectPath(input: string): string {
  if (!input) return input;
  const m = input.match(/\/object\/(?:public|sign)\/hostel-photos\/([^?]+)/);
  if (m) return decodeURIComponent(m[1]);
  // Already a path
  return input.replace(/^hostel-photos\//, "");
}

export function useSignedHostelPhoto(src?: string | null) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!src) { setUrl(null); return; }
    const path = toObjectPath(src);
    supabase.storage.from("hostel-photos").createSignedUrl(path, 60 * 60).then(({ data }) => {
      if (!cancelled) setUrl(data?.signedUrl ?? null);
    });
    return () => { cancelled = true; };
  }, [src]);

  return url;
}

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string | null;
}

export function HostelPhoto({ src, alt = "", ...rest }: Props) {
  const signed = useSignedHostelPhoto(src);
  if (!signed) return <div className="h-full w-full bg-muted" aria-label={alt} />;
  return <img src={signed} alt={alt} {...rest} />;
}
