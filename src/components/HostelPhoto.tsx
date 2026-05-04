import { supabase } from "@/integrations/supabase/client";

// Extracts the storage object path from either a stored public URL or a raw path
function toObjectPath(input: string): string {
  if (!input) return input;
  const m = input.match(/\/object\/(?:public|sign)\/hostel-photos\/([^?]+)/);
  if (m) return decodeURIComponent(m[1]);
  return input.replace(/^hostel-photos\//, "");
}

export function getHostelPhotoUrl(src?: string | null): string | null {
  if (!src) return null;
  const path = toObjectPath(src);
  const { data } = supabase.storage.from("hostel-photos").getPublicUrl(path);
  return data.publicUrl;
}

interface Props extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string | null;
}

export function HostelPhoto({ src, alt = "", ...rest }: Props) {
  const url = getHostelPhotoUrl(src);
  if (!url) return <div className="h-full w-full bg-muted" aria-label={alt} />;
  return <img src={url} alt={alt} {...rest} />;
}
