import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const VISIBLE_MS = 5000;
const DELAY_MS = 2500;
const SEEN_KEY = "unistay.signin-nudge";

/**
 * A small note at the top right for visitors who are not signed in, on the houses pages:
 * landlord contacts are for signed-in students (stops spam calls). It never blocks scrolling,
 * drains a bar for 5 seconds and then goes away by itself, or sooner with the X. Shown once per visit.
 */
const SignInNudge = () => {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  const eligible = !loading && !user && (pathname === "/houses" || pathname.startsWith("/hostels/"));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!eligible) { setOpen(false); return; }
    try { if (sessionStorage.getItem(SEEN_KEY)) return; } catch { /* storage blocked: still show once */ }
    const show = setTimeout(() => {
      setOpen(true);
      try { sessionStorage.setItem(SEEN_KEY, "1"); } catch { /* ignore */ }
    }, DELAY_MS);
    return () => clearTimeout(show);
  }, [eligible]);

  useEffect(() => {
    if (!open) return;
    const hide = setTimeout(() => setOpen(false), VISIBLE_MS);
    return () => clearTimeout(hide);
  }, [open]);

  if (!open || !eligible) return null;
  return (
    <div className="pointer-events-none fixed right-3 top-[4.5rem] z-40 w-[min(20rem,calc(100vw-1.5rem))] animate-in fade-in slide-in-from-top-2 duration-300" role="status">
      <div className="pointer-events-auto overflow-hidden rounded-xl border bg-card shadow-lg">
        <div className="flex items-start gap-2 p-3 pr-2">
          <p className="flex-1 text-sm leading-snug text-foreground">
            Help us keep landlords spam-free. <Link to="/auth" className="font-semibold text-primary underline-offset-2 hover:underline">Create a free account or sign in</Link> to see their contact details.
          </p>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-mr-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="h-1 w-full bg-muted">
          <div className="h-full origin-left bg-primary" style={{ animation: `nudge-drain ${VISIBLE_MS}ms linear forwards` }} />
        </div>
      </div>
      <style>{"@keyframes nudge-drain{from{transform:scaleX(1)}to{transform:scaleX(0)}}"}</style>
    </div>
  );
};

export default SignInNudge;
