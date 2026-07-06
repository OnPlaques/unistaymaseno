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
  name: "get_hostel",
  title: "Get hostel details",
  description: "Fetch full public details for a single UNISTAY hostel by id, including recent reviews.",
  inputSchema: {
    id: z.string().uuid().describe("Hostel id (uuid)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }) => {
    const client = anonClient();
    const [hostelRes, reviewsRes] = await Promise.all([
      client.from("hostels_public").select("*").eq("id", id).maybeSingle(),
      client
        .from("hostel_reviews")
        .select("rating,comment,created_at")
        .eq("hostel_id", id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (hostelRes.error) {
      return { content: [{ type: "text", text: `Error: ${hostelRes.error.message}` }], isError: true };
    }
    if (!hostelRes.data) {
      return { content: [{ type: "text", text: "Hostel not found." }], isError: true };
    }
    const payload = { hostel: hostelRes.data, reviews: reviewsRes.data ?? [] };
    return {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    };
  },
});
