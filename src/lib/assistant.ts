// Client for the "assistant-chat" Supabase edge function. No secrets here: the AI keys live on the server.
export type AssistantListing = {
  id: string; title: string; campus: string; location_text?: string | null; rent: number;
  billing_period: string; room_type?: string | null; amenities?: string[] | null; photos?: string[] | null;
};
export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ChatReply = { reply: string; listings: AssistantListing[]; actions: string[]; mode: "ai" | "guided"; aiUnavailable?: boolean };

export const SUPPORT_PHONE = "0107774680";
export const supportWhatsApp = `https://wa.me/254${SUPPORT_PHONE.replace(/^0/, "")}`;
export const supportTel = `tel:+254${SUPPORT_PHONE.replace(/^0/, "")}`;

const endpoint = () => `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/assistant-chat`;
const headers = () => ({ "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string });

export class AssistantError extends Error {
  constructor(public kind: "rate_limit" | "failed", message: string) { super(message); }
}

async function post(body: unknown, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await fetch(endpoint(), { method: "POST", headers: headers(), body: JSON.stringify(body), signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new AssistantError("failed", "network");
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 429) throw new AssistantError("rate_limit", data?.error || "Too many messages");
  if (!res.ok) throw new AssistantError("failed", data?.error || "failed");
  return data;
}

export const sendChat = (message: string, history: ChatTurn[], signal?: AbortSignal): Promise<ChatReply> =>
  post({ action: "chat", message, history }, signal);

export const sendFeedback = (p: { rating: "helpful" | "not_helpful"; reason?: string; question?: string; answer?: string; sessionId: string }) =>
  post({ action: "feedback", ...p });

/* ---------- Clarifying questions and "notify me" alerts ---------- */
import { supabase } from "@/integrations/supabase/client";

export type Choice = { kind: "area" | "property"; value: string };
export type ClarifyOption = { label: string; kind: "area" | "property"; value: string };
export type FollowOffer = {
  campus_code: string; location_label: string | null; location_terms: string[];
  room_type: string | null; max_budget: number | null; label: string;
};
export type Follow = { id: string; campus_code: string; location_label: string | null; room_type: string | null; max_budget: number | null };

export const sendChatWithChoice = (message: string, history: ChatTurn[], choice: Choice | undefined, signal?: AbortSignal): Promise<ChatReply & { clarify?: { options: ClarifyOption[] }; followOffer?: FollowOffer | null }> =>
  post({ action: "chat", message, history, ...(choice ? { choice } : {}) }, signal);

// Alerts live in the student's own account (database rules let people see and change only their own).
export async function saveFollow(userId: string, o: FollowOffer): Promise<"saved" | "duplicate" | "limit" | "failed"> {
  const { error } = await (supabase as any).from("assistant_location_follows").insert({
    user_id: userId, campus_code: o.campus_code, location_label: o.location_label,
    location_terms: o.location_terms, room_type: o.room_type, max_budget: o.max_budget,
  });
  if (!error) return "saved";
  if (error.code === "23505") return "duplicate";
  if (/up to 10/i.test(error.message || "")) return "limit";
  return "failed";
}
export async function listFollows(): Promise<Follow[]> {
  const { data } = await (supabase as any).from("assistant_location_follows")
    .select("id,campus_code,location_label,room_type,max_budget").order("created_at", { ascending: false });
  return (data as Follow[]) ?? [];
}
export async function removeFollow(id: string): Promise<boolean> {
  const { error } = await (supabase as any).from("assistant_location_follows").delete().eq("id", id);
  return !error;
}
