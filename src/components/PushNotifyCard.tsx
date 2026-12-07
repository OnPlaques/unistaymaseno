import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { disablePush, enablePush, isIos, isStandalone, isSubscribed, pushSupported } from "@/lib/push";
import { toast } from "sonner";

const DISMISS_KEY = "unistay.push.dismissed";

interface Props {
  /** What this person will be told about, in one short phrase. */
  topic: string;
  /** "prompt" hides itself once on or dismissed; "setting" always shows an on/off control. */
  mode?: "prompt" | "setting";
}

/** Opt-in for phone notifications. Registers nothing until the person taps Turn on. */
export const PushNotifyCard = ({ topic, mode = "prompt" }: Props) => {
  const { user } = useAuth();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === "1"; } catch { return false; }
  });

  useEffect(() => { isSubscribed().then(setOn); }, [user?.id]);

  if (!user || on === null) return null;
  const needsIosInstall = isIos() && !isStandalone() && !pushSupported();
  const blocked = typeof Notification !== "undefined" && Notification.permission === "denied";
  if (mode === "prompt" && (on || dismissed)) return null;
  if (!pushSupported() && !needsIosInstall) return mode === "setting" ? <Card className="p-4 text-sm text-muted-foreground">This browser cannot show phone notifications.</Card> : null;

  const turnOn = async () => {
    setBusy(true);
    const r = await enablePush(user.id);
    setBusy(false);
    if (r === "ok") { setOn(true); toast.success("Notifications are on"); }
    else if (r === "denied") toast.error("Notifications are blocked. Allow them in your browser's site settings, then try again.");
    else if (r === "ios-install") toast.info("On iPhone, tap Share, then Add to Home Screen, and open UniStay from there.");
    else toast.error("Could not turn on notifications. Please try again.");
  };
  const turnOff = async () => { setBusy(true); await disablePush(); setBusy(false); setOn(false); toast.success("Notifications are off"); };
  const dismiss = () => { try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ } setDismissed(true); };

  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="flex min-w-0 items-start gap-3">
        {on ? <Bell className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />}
        <div className="text-sm">
          <div className="font-semibold">{on ? "Phone notifications are on" : "Get notified on your phone"}</div>
          <p className="text-muted-foreground">
            {on ? `You will be told about ${topic}.` : `Get a pop-up for ${topic}.`}
            {needsIosInstall && " On iPhone, first tap Share, then Add to Home Screen, and open UniStay from the home screen."}
            {blocked && !on && " Notifications are blocked for this site in your browser settings."}
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        {on
          ? <Button size="sm" variant="outline" onClick={turnOff} disabled={busy}>Turn off</Button>
          : <Button size="sm" onClick={turnOn} disabled={busy || needsIosInstall}>{busy ? "Turning on…" : "Turn on"}</Button>}
        {mode === "prompt" && !on && <Button size="sm" variant="ghost" onClick={dismiss}>Not now</Button>}
      </div>
    </Card>
  );
};
