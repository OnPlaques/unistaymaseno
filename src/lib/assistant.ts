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
