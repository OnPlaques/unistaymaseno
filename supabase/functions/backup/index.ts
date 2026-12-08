// UniStay backup. Saves a JSON copy of the important tables to the private "backups" bucket.
//  - the weekly database schedule calls it with the shared x-hook-secret;
//  - an admin can call it from the Backups tab with their own sign-in.
// Secrets and push subscriptions are never included. The newest 12 backups are kept.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hook-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const TABLES = [
  "profiles", "user_roles", "hostels", "hostel_room_types", "hostel_media", "booking_requests",
  "landlord_contacts", "landlord_verifications", "hostel_reviews", "favorites", "waiting_list",
  "roommate_profiles", "roommate_matches", "notifications", "admin_notifications", "payment_requests",
  "fraud_alerts", "admin_access_requests", "assistant_location_follows",
];
const KEEP = 12;
const PAGE = 1000;

async function readAll(table: string) {
  const rows: unknown[] = [];
  for (const orderBy of ["id", "created_at", null]) {
    rows.length = 0;
    let failed = false;
    for (let from = 0; ; from += PAGE) {
      let q = admin.from(table).select("*").range(from, from + PAGE - 1);
      if (orderBy) q = q.order(orderBy);
      const { data, error } = await q;
      if (error) { failed = true; break; }
      rows.push(...(data ?? []));
      if (!data || data.length < PAGE) break;
    }
    if (!failed) return rows;
  }
  throw new Error(`could not read ${table}`);
}

async function allowed(req: Request) {
  const secret = req.headers.get("x-hook-secret");
  if (secret) {
    const { data } = await admin.from("push_config").select("hook_secret").eq("id", 1).maybeSingle();
    return !!data && data.hook_secret === secret;
  }
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const { data: u } = await admin.auth.getUser(token);
  if (!u?.user) return false;
  const { data: r } = await admin.from("user_roles").select("role").eq("user_id", u.user.id).eq("role", "admin").maybeSingle();
  return !!r;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!(await allowed(req))) return json({ error: "forbidden" }, 403);

  try {
    const counts: Record<string, number> = {};
    const tables: Record<string, unknown[]> = {};
    for (const t of TABLES) {
      tables[t] = await readAll(t);
      counts[t] = tables[t].length;
    }
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
    const path = `backup-${stamp}.json`;
    const body = JSON.stringify({ exported_at: new Date().toISOString(), counts, tables });
    const { error } = await admin.storage.from("backups").upload(path, new Blob([body], { type: "application/json" }), {
      contentType: "application/json", upsert: true,
    });
    if (error) throw error;

    const { data: files } = await admin.storage.from("backups").list("", { limit: 200, sortBy: { column: "name", order: "desc" } });
    const old = (files ?? []).filter((f) => f.name.startsWith("backup-")).slice(KEEP).map((f) => f.name);
    if (old.length) await admin.storage.from("backups").remove(old);

    return json({ ok: true, path, bytes: body.length, counts, pruned: old.length });
  } catch (e) {
    return json({ ok: false, error: String((e as Error)?.message ?? e) }, 500);
  }
});
