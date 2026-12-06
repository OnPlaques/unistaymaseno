import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ArrowUp, Bell, BellOff, Bot, Home, MapPin, MessageCircle, MessageSquare, Phone, RotateCcw, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { HostelPhoto } from "@/components/HostelPhoto";
import { campusLabel } from "@/lib/unistay";
import {
  AssistantError, sendChatWithChoice, sendFeedback, supportTel, supportWhatsApp, SUPPORT_PHONE,
  saveFollow, listFollows, removeFollow,
  type AssistantListing, type Choice, type ClarifyOption, type FollowOffer, type Follow,
} from "@/lib/assistant";

type Msg = {
  id: string; role: "assistant" | "user"; text: string;
  listings?: AssistantListing[]; actions?: string[];
  rateable?: boolean; question?: string; // set on AI/guided answers that can get feedback
  support?: boolean; error?: boolean;
  clarify?: ClarifyOption[];       // "Do you mean the area or the property?" choices
  followOffer?: FollowOffer;       // "Notify me when available"
  signIn?: boolean;                // shows Sign in / Create account links
  follows?: Follow[];              // the student's alerts, each with a stop button
};
const PENDING = "unistay:assistant:pendingFollow";
const CAMPUS_NAMES: Record<string, string> = { main: "Maseno Main Campus", kisumu: "Kisumu City Campus", yala: "Odera Akang’o Campus" };
const followName = (f: Pick<Follow, "campus_code" | "location_label">) => f.location_label ? `${f.location_label}, ${CAMPUS_NAMES[f.campus_code] ?? ""}` : (CAMPUS_NAMES[f.campus_code] ?? "that campus");

const QUICK = ["Find accommodation", "Explore campuses", "How UniStay works", "Account & registration", "Contact support"];
const QUICK_QUERY: Record<string, string> = {
  "Find accommodation": "Show me available accommodation",
  "Explore campuses": "Which campuses does UniStay cover?",
  "How UniStay works": "How does UniStay work?",
  "Account & registration": "How do I create an account?",
};
const AMENITY_CHOICES: Record<string, string> = {
  "Reliable water": "water", "Wi-Fi": "wifi", "Security / watchman": "security",
  "Private bathroom": "private bathroom", "Kitchen": "kitchen", "Electricity": "electricity",
};
const WELCOME: Msg = {
  id: "welcome", role: "assistant",
  text: "Hi there! 👋 Welcome to UniStay. Are you looking for accommodation around campus, or is there something else I can help you with?",
  actions: QUICK,
};
const STORE = "unistay:assistant:v1";
const money = (n: number) => `KSh ${Number(n || 0).toLocaleString("en-KE")}`;
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));

const loadStore = (): { messages: Msg[]; sessionId: string } => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORE) || "null");
    if (raw?.messages?.length && raw.sessionId) return raw;
  } catch { /* storage unavailable */ }
  return { messages: [WELCOME], sessionId: uid() };
};

export default function AssistantWidget() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [{ messages, sessionId }, setStore] = useState(loadStore);
  const setMessages = (fn: (m: Msg[]) => Msg[]) => setStore((s) => ({ ...s, messages: fn(s.messages) }));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [awaitingBudget, setAwaitingBudget] = useState(false);
  const [lastSearch, setLastSearch] = useState("");
  const [given, setGiven] = useState<Record<string, "helpful" | "not_helpful" | "sent">>({});
  const [teaser, setTeaser] = useState(false);
  const [vh, setVh] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

  // Keep the conversation for this browser session.
  useEffect(() => {
    try { sessionStorage.setItem(STORE, JSON.stringify({ messages: messages.slice(-30), sessionId })); } catch { /* ignore */ }
  }, [messages, sessionId]);

  // One-time friendly nudge after a few seconds.
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem("unistay:assistant:teased") === "1"; } catch { /* ignore */ }
    if (seen) return;
    const t = setTimeout(() => {
      setTeaser(true);
      try { sessionStorage.setItem("unistay:assistant:teased", "1"); } catch { /* ignore */ }
      setTimeout(() => setTeaser(false), 7000);
    }, 5000);
    return () => clearTimeout(t);
  }, []);

  // On phones the panel is full screen. Track the visible height so the on-screen keyboard never covers the input.
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    const update = () => setVh(vv ? vv.height : null);
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    const mobile = window.matchMedia("(max-width: 639px)").matches;
    const prev = document.body.style.overflow;
    if (mobile) document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    if (!coarse) setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      vv?.removeEventListener("resize", update); vv?.removeEventListener("scroll", update);
      document.body.style.overflow = prev; window.removeEventListener("keydown", onKey);
    };
  }, [open, coarse]);

  useEffect(() => { if (open) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, busy, open]);
  useEffect(() => () => abortRef.current?.abort(), []);

  const add = (m: Omit<Msg, "id">) => setMessages((all) => [...all, { ...m, id: uid() }]);

  const send = useCallback(async (raw: string, choice?: Choice, shownText?: string) => {
    let text = raw.trim();
    if (!text || busy) return;
    // After "Set budget", a bare number means "this is my maximum".
    const bare = text.replace(/[,\s]/g, "").replace(/^ksh/i, "");
    if (awaitingBudget && /^\d{3,6}$/.test(bare)) { text = `${lastSearch || "Show me available accommodation"} under ${bare}`; setAwaitingBudget(false); }
    const shown = (shownText ?? raw).trim();
    const history = messages.filter((m) => m.id !== "welcome" && !m.error && !m.support).slice(-8).map((m) => ({ role: m.role, content: m.text }));
    add({ role: "user", text: shown });
    setInput(""); setBusy(true);
    if (coarse) inputRef.current?.blur(); // close the phone keyboard so the answer is visible
    abortRef.current?.abort();
    const ctrl = new AbortController(); abortRef.current = ctrl;
    try {
      const r = await sendChatWithChoice(text, history, choice, ctrl.signal);
      if (!choice && (r.listings?.length || r.followOffer || r.clarify || /find|show|accommodation|bedsitter|room|house/i.test(text))) setLastSearch(text);
      add({
        role: "assistant", text: r.reply, listings: r.listings, actions: r.actions, question: text,
        rateable: !r.clarify, clarify: r.clarify?.options, followOffer: r.followOffer ?? undefined,
      });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      const limited = e instanceof AssistantError && e.kind === "rate_limit";
      add({
        role: "assistant", error: true, support: true,
        text: limited
          ? "You are sending messages quickly. Please wait a few seconds and try again."
          : `I’m having trouble reaching the assistant right now. Please try again in a moment, or contact UniStay support on WhatsApp or by phone at ${SUPPORT_PHONE}.`,
      });
    } finally { setBusy(false); }
  }, [awaitingBudget, busy, coarse, lastSearch, messages]);

  const onAction = (a: string) => {
    if (a === "My alerts") return void showAlerts();
    if (a === "Contact support") {
      add({ role: "user", text: a });
      add({ role: "assistant", text: `You can reach UniStay support on WhatsApp or by phone at ${SUPPORT_PHONE}.`, support: true });
      return;
    }
    if (QUICK_QUERY[a]) return void send(QUICK_QUERY[a]);
    if (a === "Set budget") {
      setAwaitingBudget(true);
      return void add({ role: "assistant", text: "What is your maximum monthly budget in KSh? Type an amount, for example 4000." });
    }
    if (a === "Choose amenities") {
      return void add({ role: "assistant", text: "Which amenities matter most? Tap any that you prefer, then choose Search.", actions: [...Object.keys(AMENITY_CHOICES), "Search"] });
    }
    if (a === "Search") {
      const words = amenities.map((x) => AMENITY_CHOICES[x]).join(", ");
      const base = lastSearch || "Show me available accommodation";
      return void send(amenities.length ? `${base} with ${words}` : base);
    }
    if (AMENITY_CHOICES[a]) return void setAmenities((c) => (c.includes(a) ? c.filter((x) => x !== a) : [...c, a]));
    void send(a);
  };

  const rate = async (m: Msg, rating: "helpful" | "not_helpful") => {
    if (given[m.id]) return;
    if (rating === "not_helpful") { setGiven((g) => ({ ...g, [m.id]: "not_helpful" })); return; } // ask for a reason next
    setGiven((g) => ({ ...g, [m.id]: "sent" }));
    sendFeedback({ rating, question: m.question, answer: m.text, sessionId }).catch(() => {});
  };
  const reason = (m: Msg, why: string) => {
    setGiven((g) => ({ ...g, [m.id]: "sent" }));
    sendFeedback({ rating: "not_helpful", reason: why, question: m.question, answer: m.text, sessionId }).catch(() => {});
  };

  // ---- "Notify me" alerts ----
  const alertSaved = (result: Awaited<ReturnType<typeof saveFollow>>, o: FollowOffer) => {
    if (result === "saved") add({ role: "assistant", text: `Done. I’ll send you a notification on UniStay when a matching house is approved in ${o.label}. You can see or stop your alerts any time.`, actions: ["My alerts"] });
    else if (result === "duplicate") add({ role: "assistant", text: `You already get alerts for ${o.label}.`, actions: ["My alerts"] });
    else if (result === "limit") add({ role: "assistant", text: "You can follow up to 10 places. Stop one of your alerts first, then try again.", actions: ["My alerts"] });
    else add({ role: "assistant", error: true, text: "I couldn’t save that alert just now. Please try again in a moment." });
  };
  const notifyMe = async (o: FollowOffer) => {
    if (!user) {
      try { sessionStorage.setItem(PENDING, JSON.stringify(o)); } catch { /* ignore */ }
      add({ role: "assistant", signIn: true, text: "Please sign in so I can save this alert to your account. I’ll finish setting it up as soon as you’re back." });
      return;
    }
    alertSaved(await saveFollow(user.id, o), o);
  };
  const showAlerts = async () => {
    if (!user) {
      add({ role: "assistant", signIn: true, text: "Sign in to see and manage your alerts." });
      return;
    }
    const list = await listFollows();
    add(list.length
      ? { role: "assistant", text: "These are the places you get alerts for. Tap one to stop alerts for it.", follows: list }
      : { role: "assistant", text: "You don’t have any alerts yet. When a search finds no houses, tap “Notify me” and I’ll tell you when one is approved." });
  };
  const stopAlert = async (f: Follow) => {
    const ok = await removeFollow(f.id);
    add(ok ? { role: "assistant", text: `Stopped alerts for ${followName(f)}.` } : { role: "assistant", error: true, text: "I couldn’t stop that alert. Please try again." });
    if (ok) setMessages((all) => all.map((m) => (m.follows ? { ...m, follows: m.follows.filter((x) => x.id !== f.id) } : m)));
  };
  // Back from signing in with an alert waiting: finish it.
  useEffect(() => {
    if (!user) return;
    let raw: string | null = null;
    try { raw = sessionStorage.getItem(PENDING); } catch { /* ignore */ }
    if (!raw) return;
    try { sessionStorage.removeItem(PENDING); } catch { /* ignore */ }
    try {
      const o = JSON.parse(raw) as FollowOffer;
      saveFollow(user.id, o).then((r) => { alertSaved(r, o); setOpen(true); });
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const reset = () => {
    abortRef.current?.abort();
    setStore({ messages: [{ ...WELCOME, id: "welcome" }], sessionId: uid() });
    setAmenities([]); setAwaitingBudget(false); setLastSearch(""); setGiven({}); setBusy(false);
  };

  return (
    <>
      {/* Floating launcher */}
      {!open && (
        <div className="fixed bottom-3 right-3 z-[60] flex items-end gap-2 sm:gap-3 sm:bottom-6 sm:right-6 pb-[env(safe-area-inset-bottom)]">
          {teaser && (
            <button
              onClick={() => { setTeaser(false); setOpen(true); }}
              className="mb-1.5 max-w-[min(150px,calc(100vw-90px))] rounded-xl rounded-br-sm border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] leading-snug font-medium sm:mb-2 sm:max-w-[220px] sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm text-slate-700 shadow-lg animate-in fade-in slide-in-from-bottom-2 duration-500"
            >
              Need help finding a place? <span className="text-amber-600">Ask UniStay</span>
            </button>
          )}
          <button
            onClick={() => setOpen(true)}
            aria-label="Open UniStay Assistant"
            className="group relative flex h-11 w-11 items-center justify-center rounded-full bg-[#0f2740] text-amber-400 sm:h-14 sm:w-14 shadow-[0_10px_30px_rgba(15,39,64,0.45)] ring-2 ring-amber-400 transition duration-300 hover:scale-110 hover:shadow-[0_14px_36px_rgba(15,39,64,0.55)] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
          >
            <span className="absolute inset-0 rounded-full ring-2 ring-amber-400/60 motion-safe:animate-ping [animation-duration:2.6s]" aria-hidden="true" />
            <MessageCircle className="relative h-5 w-5 sm:h-6 sm:w-6 transition-transform duration-300 group-hover:rotate-6" />
          </button>
        </div>
      )}

      {/* Chat panel */}
      {open && (
        <div
          role="dialog" aria-label="UniStay Assistant" aria-modal="false"
          style={vh && window.innerWidth < 640 ? { height: vh } : undefined}
          className="fixed inset-x-0 bottom-0 z-[70] flex h-[100dvh] flex-col overflow-hidden bg-white shadow-2xl origin-bottom-right animate-in fade-in zoom-in-95 slide-in-from-bottom-4 duration-300 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-[400px] sm:rounded-2xl sm:border sm:border-slate-200"
        >
          <div className="flex items-center gap-3 bg-[#0f2740] px-4 py-3 text-white">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-[#0f2740]"><Home className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">UniStay Assistant</p>
              <p className="flex items-center gap-1.5 text-xs text-white/70"><i className="h-2 w-2 rounded-full bg-emerald-400" />Online · ready to help</p>
            </div>
            {user && <button onClick={showAlerts} title="My alerts" aria-label="My alerts" className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white [@media(pointer:coarse)]:p-3"><Bell className="h-4 w-4" /></button>}
            <button onClick={reset} title="Start over" aria-label="Start a new conversation" className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white [@media(pointer:coarse)]:p-3"><RotateCcw className="h-4 w-4" /></button>
            <button onClick={() => setOpen(false)} aria-label="Close assistant" className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white [@media(pointer:coarse)]:p-3"><X className="h-5 w-5" /></button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-slate-50 px-3 py-4" aria-live="polite">
            {messages.map((m) => (
              <div key={m.id} className={`flex gap-2 animate-in fade-in slide-in-from-bottom-1 duration-300 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                <span className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${m.role === "user" ? "bg-amber-400 text-[#0f2740]" : "bg-[#0f2740] text-amber-400"}`}>
                  {m.role === "user" ? "Y" : <Bot className="h-4 w-4" />}
                </span>
                <div className={`flex min-w-0 max-w-[85%] flex-col gap-2 ${m.role === "user" ? "items-end" : "items-start"}`}>
                  <div className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${m.role === "user" ? "rounded-tr-sm bg-[#0f2740] text-white" : m.error ? "rounded-tl-sm border border-red-200 bg-red-50 text-red-800" : "rounded-tl-sm border border-slate-200 bg-white text-slate-800"}`}>{m.text}</div>

                  {m.listings?.map((h) => (
                    <Link key={h.id} to={`/hostels/${h.id}`} onClick={() => { if (window.innerWidth < 640) setOpen(false); }}
                      className="group flex w-full overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition duration-300 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md">
                      <div className="h-24 w-24 shrink-0 overflow-hidden bg-slate-100">
                        {h.photos?.[0]
                          ? <HostelPhoto src={h.photos[0]} alt={h.title} loading="lazy" width={96} height={96} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                          : <div className="flex h-full w-full items-center justify-center text-slate-300"><Home className="h-7 w-7" /></div>}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between p-2.5">
                        <div>
                          <p className="truncate text-sm font-semibold text-slate-900">{h.title || h.room_type || "Student accommodation"}</p>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500"><MapPin className="h-3 w-3 shrink-0" />{h.location_text || campusLabel(h.campus as any)}</p>
                        </div>
                        <div className="flex items-end justify-between gap-2">
                          <p className="text-sm font-bold text-[#0f2740]">{money(h.rent)}<span className="text-[11px] font-normal text-slate-500"> /{h.billing_period === "semester" ? "semester" : "month"}</span></p>
                          <span className="text-xs font-semibold text-amber-600 group-hover:underline">View house →</span>
                        </div>
                      </div>
                    </Link>
                  ))}

                  {m.clarify && (
                    <div className="flex flex-wrap gap-2">
                      {m.clarify.map((o) => (
                        <button key={o.kind + o.value} disabled={busy} onClick={() => void send(m.question || "", { kind: o.kind, value: o.value }, o.label)}
                          className="rounded-full border border-[#0f2740] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f2740] transition hover:bg-[#0f2740] hover:text-white active:scale-95 disabled:opacity-50">{o.label}</button>
                      ))}
                    </div>
                  )}

                  {m.followOffer && (
                    <button onClick={() => notifyMe(m.followOffer!)} disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-4 py-2.5 text-xs font-bold text-[#0f2740] shadow-sm transition hover:bg-amber-400 active:scale-95 disabled:opacity-50"><Bell className="h-3.5 w-3.5" />Notify me when available</button>
                  )}

                  {m.signIn && (
                    <div className="flex flex-wrap gap-2">
                      <Link to={`/auth?next=${encodeURIComponent(pathname)}`} onClick={() => setOpen(false)} className="rounded-full bg-[#0f2740] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#16365a]">Sign in</Link>
                      <Link to={`/auth?mode=signup&next=${encodeURIComponent(pathname)}`} onClick={() => setOpen(false)} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">Create account</Link>
                    </div>
                  )}

                  {m.follows && (
                    <div className="flex w-full flex-col gap-2">
                      {m.follows.map((f) => (
                        <button key={f.id} onClick={() => stopAlert(f)} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-xs transition hover:border-red-300 hover:bg-red-50">
                          <span className="min-w-0"><span className="block truncate font-semibold text-slate-800">{followName(f)}</span><span className="text-slate-500">{[f.room_type?.replace("_", " "), f.max_budget ? `up to KSh ${f.max_budget.toLocaleString("en-KE")}` : null].filter(Boolean).join(" · ") || "Any house"}</span></span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-red-600"><BellOff className="h-3.5 w-3.5" />Stop</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {m.support && (
                    <div className="flex flex-wrap gap-2">
                      <a href={supportWhatsApp} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"><MessageSquare className="h-3.5 w-3.5" />WhatsApp</a>
                      <a href={supportTel} className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"><Phone className="h-3.5 w-3.5" />Call {SUPPORT_PHONE}</a>
                    </div>
                  )}

                  {m.actions && (
                    <div className="flex flex-wrap gap-2">
                      {m.actions.map((a) => {
                        const on = a in AMENITY_CHOICES && amenities.includes(a);
                        return (
                          <button key={a} onClick={() => onAction(a)} disabled={busy}
                            className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${on ? "border-amber-500 bg-amber-100 text-amber-900" : a === "Search" ? "border-[#0f2740] bg-[#0f2740] text-white hover:bg-[#16365a]" : "border-slate-300 bg-white text-slate-700 hover:border-amber-400 hover:bg-amber-50"}`}>{a}</button>
                        );
                      })}
                    </div>
                  )}

                  {m.rateable && (
                    <div className="flex flex-wrap items-center gap-1 text-xs text-slate-400">
                      {!given[m.id] && (<>
                        <span className="mr-1">Was this helpful?</span>
                        <button onClick={() => rate(m, "helpful")} aria-label="Helpful" className="rounded-full p-1.5 transition hover:bg-emerald-50 hover:text-emerald-600 active:scale-90 [@media(pointer:coarse)]:p-2.5"><ThumbsUp className="h-3.5 w-3.5" /></button>
                        <button onClick={() => rate(m, "not_helpful")} aria-label="Not helpful" className="rounded-full p-1.5 transition hover:bg-red-50 hover:text-red-600 active:scale-90 [@media(pointer:coarse)]:p-2.5"><ThumbsDown className="h-3.5 w-3.5" /></button>
                      </>)}
                      {given[m.id] === "not_helpful" && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>What went wrong?</span>
                          {["Wrong information", "Didn’t understand me", "No houses shown"].map((w) => (
                            <button key={w} onClick={() => reason(m, w)} className="rounded-full border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-600 transition hover:border-red-300 hover:bg-red-50">{w}</button>
                          ))}
                          <button onClick={() => reason(m, "")} className="px-1.5 py-1.5 underline-offset-2 hover:underline">Skip</button>
                        </div>
                      )}
                      {given[m.id] === "sent" && <span className="text-emerald-600">Thanks for your feedback.</span>}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex gap-2">
                <span className="mt-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#0f2740] text-amber-400"><Bot className="h-4 w-4" /></span>
                <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm border border-slate-200 bg-white px-4 py-3" aria-label="UniStay Assistant is typing">
                  {[0, 150, 300].map((d) => <i key={d} className="h-2 w-2 rounded-full bg-slate-400 motion-safe:animate-bounce" style={{ animationDelay: `${d}ms` }} />)}
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="border-t border-slate-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-center gap-2">
              <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} enterKeyHint="send" autoComplete="off"
                placeholder="Type your message…" aria-label="Message UniStay Assistant"
                className="h-11 min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-200 sm:text-sm" />
              <button type="submit" disabled={!input.trim() || busy} aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[#0f2740] transition hover:bg-amber-400 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"><ArrowUp className="h-5 w-5" /></button>
            </form>
            <p className="mt-2 text-center text-[11px] leading-4 text-slate-400">Answers may need checking. Please don’t share personal details. Feedback shares your question and the answer with UniStay to improve it.</p>
          </div>
        </div>
      )}
    </>
  );
}
