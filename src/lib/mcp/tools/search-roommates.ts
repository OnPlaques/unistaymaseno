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
  name: "search_roommates",
  title: "Search roommate cards",
  description: "Browse public UNISTAY roommate profile cards. Optionally filter by campus.",
  inputSchema: {
    campus: z.string().trim().max(50).optional().describe("Campus slug filter."),
    limit: z.number().int().min(1).max(50).optional().describe("Max results (default 20)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ campus, limit }) => {
    const client = anonClient();
    let q = client.from("roommate_profile_cards").select("*").limit(limit ?? 20);
    if (campus) q = q.eq("campus", campus as any);
    const { data, error } = await q;
    if (error) {
      return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
    }
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { roommates: data ?? [] },
    };
  },
});
