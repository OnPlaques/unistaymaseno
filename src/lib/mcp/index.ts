import { auth, defineMcp } from "@lovable.dev/mcp-js";
import searchHostels from "./tools/search-hostels";
import getHostel from "./tools/get-hostel";
import searchRoommates from "./tools/search-roommates";

const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "unistay-mcp",
  title: "UNISTAY",
  version: "0.1.0",
  instructions:
    "UNISTAY tools for browsing student hostels and roommate profiles. Use `search_hostels` to find listings by campus, price, or keywords; `get_hostel` for full details of one hostel; and `search_roommates` to browse public roommate cards.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [searchHostels, getHostel, searchRoommates],
});
