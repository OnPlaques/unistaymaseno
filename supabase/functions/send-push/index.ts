// UniStay push sender.
//  GET  -> returns the public VAPID key (creates the key pair on first use).
//  POST -> sends a phone notification. Only the database may call this: it must carry the shared x-hook-secret.
// Keys and the secret live in the server-only push_config table, never in the browser or the repo.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hook-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

async function loadConfig() {
  const { data } = await admin.from("push_config").select("*").eq("id", 1).maybeSingle();
  if (!data) return null;
  if (!data.vapid_public || !data.vapid_private) {
    const keys = webpush.generateVAPIDKeys();
    // Only fill when still empty, so two first calls cannot overwrite each other.
    await admin.from("push_config").update({ vapid_public: keys.publicKey, vapid_private: keys.privateKey })
      .eq("id", 1).is("vapid_public", null);
    const { data: again } = await admin.from("push_config").select("*").eq("id", 1).maybeSingle();
    return again;
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const cfg = await loadConfig();
  if (!cfg) return json({ error: "not configured" }, 500);

  if (req.method === "GET") return json({ publicKey: cfg.vapid_public });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (req.headers.get("x-hook-secret") !== cfg.hook_secret) return json({ error: "forbidden" }, 403);

  let p: any;
  try { p = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  const title = String(p.title ?? "UniStay").slice(0, 120);
  const body = String(p.body ?? "").slice(0, 300);
  const url = typeof p.url === "string" && p.url.startsWith("/") ? p.url : "/";

  let userIds: string[] = [];
  if (p.kind === "admin") {
    const { data } = await admin.from("user_roles").select("user_id").eq("role", "admin");
    userIds = (data ?? []).map((r: any) => r.user_id);
  } else if (typeof p.user_id === "string") {
    userIds = [p.user_id];
  }
  if (!userIds.length) return json({ sent: 0 });

  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").in("user_id", userIds);
  webpush.setVapidDetails("mailto:no-reply@unistaymaseno.com", cfg.vapid_public, cfg.vapid_private);
  const payload = JSON.stringify({ title, body, url });
  let sent = 0;
  const dead: string[] = [];
  await Promise.all((subs ?? []).map(async (s: any) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400 });
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) dead.push(s.id);
    }
  }));
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead);
  return json({ sent, removed: dead.length });
});
