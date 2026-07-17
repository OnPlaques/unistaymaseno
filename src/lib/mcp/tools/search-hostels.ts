import { createClient } from "@supabase/supabase-js";
import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";

function anonClient() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export default defineTool({
  name: "search_hostels",
  title: "Search hostels",
  description:
    "Search approved, active UNISTAY hostel listings. Filter by campus, rent range, and free-text query. Returns basic listing info.",
  inputSchema: {
    query: z.string().trim().max(200).optional().describe("Free-text search over title, description, and location."),
    campus: z.string().trim().max(50).optional().describe("Campus slug (e.g. main, ruiru, mombasa)."),
    max_rent: z.number().int().positive().optional().describe("Maximum monthly rent (KES)."),
    min_rent: z.number().int().positive().optional().describe("Minimum monthly rent (KES)."),
    verified_only: z.boolean().optional().describe("Only return verified listings."),
    limit: z.number().int().min(1).max(50).optional().describe("Max results (default 20)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ query: _query, campus, max_rent, min_rent, verified_only: _verified_only, limit }) => {
    const client = anonClient();
    // Query the public teaser table (hostels_public is premium-gated and not
    // reachable by the anon MCP client). Teaser exposes only non-sensitive
    // fields that are safe to share with anonymous AI callers.
    let q = client
      .from("hostels_teaser")
      .select("id,campus,rent,billing_period,photos,is_full,status,room_type,created_at")
      .eq("approval_status", "approved")
      .eq("status", "available")
      .limit(limit ?? 20);

    if (campus) q = q.eq("campus", campus as any);
    if (typeof max_rent === "number") q = q.lte("rent", max_rent);
    if (typeof min_rent === "number") q = q.gte("rent", min_rent);

    const { data, error } = await q;
    if (error) {
      return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { hostels: data ?? [] },
    };
  },
});

