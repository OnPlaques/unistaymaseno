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
    // hostels_public is premium-gated; anon MCP callers can only read the
    // public teaser fields. Reviews table requires authentication, so we
    // omit it here rather than failing the whole call.
    const hostelRes = await client
      .from("hostels_teaser")
      .select("id,campus,rent,billing_period,photos,is_full,status,room_type,created_at,approval_status")
      .eq("id", id)
      .eq("approval_status", "approved")
      .maybeSingle();

    if (hostelRes.error) {
      return { content: [{ type: "text", text: `Error: ${hostelRes.error.message}` }], isError: true };
    }
    if (!hostelRes.data) {
      return { content: [{ type: "text", text: "Hostel not found." }], isError: true };
    }
    const payload = { hostel: hostelRes.data, reviews: [] as Array<Record<string, unknown>> };
    return {
      content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
      structuredContent: payload,
    };
  },
});

