// Serves /sitemap-hostels.xml (one entry per approved house, always current).
// Every other path is answered by the static site, exactly as before.

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SITE_URL: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildHostelSitemap(site: string, rows: { id: string; updated_at?: string | null; created_at?: string | null }[]): string {
  const urls = rows
    .filter((r) => /^[0-9a-f-]{36}$/i.test(r.id))
    .map((r) => {
      const last = (r.updated_at || r.created_at || "").slice(0, 10);
      return `  <url>\n    <loc>${esc(`${site}/hostels/${r.id}`)}</loc>\n${/^\d{4}-\d{2}-\d{2}$/.test(last) ? `    <lastmod>${last}</lastmod>\n` : ""}    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`;
    })
    .join("\n");
  // An empty <urlset> is invalid XML for search engines, so always list the browse page too.
  const home = `  <url>\n    <loc>${esc(`${site}/`)}</loc>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${home}${urls ? `\n${urls}` : ""}\n</urlset>\n`;
}

type HostelRow = { id: string; title: string | null; description: string | null; campus: string | null; rent: number | null; billing_period: string | null; photos: string[] | null };

const CAMPUS_NAMES: Record<string, string> = { main: "Maseno Main Campus", kisumu: "Kisumu City Campus", yala: "Odera Akang'o Campus" };

// Only photos stored in the public bucket can be shown in a link preview.
export function publicPhotoUrl(supabaseUrl: string, photo?: string | null): string | null {
  if (!photo) return null;
  const pub = photo.match(/\/object\/public\/hostel-photos\/([^?]+)/);
  if (pub) return `${supabaseUrl}/storage/v1/object/public/hostel-photos/${pub[1]}`;
  if (/^https?:\/\//.test(photo) || photo.startsWith("hostel-media/") || /\/(photos|videos)\//.test(photo)) return null;
  return `${supabaseUrl}/storage/v1/object/public/hostel-photos/${photo.replace(/^hostel-photos\//, "")}`;
}

export function previewText(h: HostelRow, campusFallback = "Maseno University") {
  const campus = (h.campus && CAMPUS_NAMES[h.campus]) || campusFallback;
  const per = h.billing_period === "semester" ? "per semester" : "per month";
  const title = `${h.title ?? "Student house"} | ${campus} student housing | UniStay`;
  const lead = `${h.title ?? "Student house"} near ${campus}${h.rent ? `: Ksh ${Number(h.rent).toLocaleString("en-KE")} ${per}` : ""}`;
  const extra = (h.description || "").replace(/\s+/g, " ").trim();
  const text = extra ? `${lead}. ${extra}` : `${lead}. Photos, amenities and landlord contact on UniStay.`;
  return { title, description: text.length > 158 ? `${text.slice(0, 155).trimEnd()}...` : text };
}

// WhatsApp, Facebook and other link-preview bots do not run JavaScript, so give each house its own tags up front.
async function houseWithPreview(request: Request, env: Env, id: string): Promise<Response> {
  const shell = await env.ASSETS.fetch(new Request(new URL("/", request.url).toString(), request));
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/hostels_public?select=id,title,description,campus,rent,billing_period,photos&id=eq.${id}&approval_status=eq.approved&limit=1`, {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: "application/json" },
      cf: { cacheTtl: 300, cacheEverything: true },
    } as RequestInit);
    if (!res.ok) return shell;
    const rows = (await res.json()) as HostelRow[];
    const h = rows[0];
    if (!h) return shell;
    const { title, description } = previewText(h);
    const page = `${env.SITE_URL}/hostels/${id}`;
    const image = publicPhotoUrl(env.SUPABASE_URL, h.photos?.[0]) ?? `${env.SITE_URL}/og-image.png`;
    const setContent = (value: string) => ({ element: (el: Element) => { el.setAttribute("content", value); } });
    return new HTMLRewriter()
      .on("title", { element: (el) => { el.setInnerContent(title); } })
      .on('meta[name="description"]', setContent(description))
      .on('meta[property="og:title"]', setContent(title))
      .on('meta[property="og:description"]', setContent(description))
      .on('meta[property="og:url"]', setContent(page))
      .on('meta[property="og:image"]', setContent(image))
      .on('meta[property="og:image:width"]', { element: (el) => { el.remove(); } })
      .on('meta[property="og:image:height"]', { element: (el) => { el.remove(); } })
      .on('meta[property="og:image:alt"]', { element: (el) => { el.setAttribute("content", `${h.title ?? "Student house"} on UniStay`); } })
      .on('meta[name="twitter:title"]', setContent(title))
      .on('meta[name="twitter:description"]', setContent(description))
      .on('meta[name="twitter:image"]', setContent(image))
      .on('link[rel="canonical"]', { element: (el) => { el.setAttribute("href", page); } })
      .transform(new Response(shell.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", ...SECURITY_HEADERS } }));
  } catch {
    return shell;
  }
}

// Same protections as public/_headers; house pages are built by this worker, so they get them here.
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(self), payment=(), usb=()",
  "Strict-Transport-Security": "max-age=31536000",
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const house = url.pathname.match(/^\/hostels\/([0-9a-f-]{36})\/?$/i);
    if (house && request.method === "GET") return houseWithPreview(request, env, house[1]);
    if (url.pathname !== "/sitemap-hostels.xml") return env.ASSETS.fetch(request);

    const now = new Date().toISOString();
    const query = `select=id,updated_at,created_at&approval_status=eq.approved&or=(listing_expires_at.is.null,listing_expires_at.gt.${now})&order=created_at.desc&limit=5000`;
    try {
      const res = await fetch(`${env.SUPABASE_URL}/rest/v1/hostels_public?${query}`, {
        headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`upstream ${res.status}`);
      const rows = (await res.json()) as { id: string; updated_at?: string; created_at?: string }[];
      return new Response(buildHostelSitemap(env.SITE_URL, rows), {
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" },
      });
    } catch {
      // Do not let search engines cache an empty list when the database is unreachable.
      return new Response("Sitemap temporarily unavailable", { status: 503, headers: { "Retry-After": "600", "Cache-Control": "no-store" } });
    }
  },
};
