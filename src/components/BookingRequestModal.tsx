import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Phone, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { logLandlordContact } from "@/lib/reservations";
import { formatKenyanPhone, displayKenyanPhone } from "@/lib/unistay";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hostelId: string;
  hostelTitle: string;
  whatsapp: string | null;
  isHostel?: boolean;
  /** Numbers are only revealed to signed-in people, so scrapers cannot harvest landlords. */
  signedIn?: boolean;
  canReserve?: boolean;
  /** Fired when the student actually taps Call or WhatsApp (not when the window merely opens). */
  onContacted?: (method: "call" | "whatsapp") => void;
};

/**
 * WhatsApp opening message. The house name is in bold, and the link to the listing follows it, so
 * WhatsApp shows the landlord a preview card with the house name and photo (the site prepares that
 * card for every /hostels/<id> link). WhatsApp cannot show a coloured or named link inside text.
 */
const whatsappText = (title: string, hostelId: string) => {
  const name = title.replace(/[*_~`]/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "your place";
  return encodeURIComponent(
    `Hi, I am interested in *${name}* listed on UniStay. Is it still available?\n${window.location.origin}/hostels/${hostelId}`
  );
};

/**
 * Contact-Landlord modal. Uses real <a> anchors — never onClick/window.open —
 * so mobile Safari, Android Chrome and desktop browsers all launch the phone
 * dialer / WhatsApp app / web.whatsapp.com correctly.
 */
export const BookingRequestModal = ({ open, onOpenChange, hostelId, hostelTitle, whatsapp, isHostel, signedIn = true, canReserve = true, onContacted }: Props) => {
  const [phone, setPhone] = useState<string | null>(null);
  const [wa, setWa] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Fetched as soon as the page is ready (not on tap), so the window opens already filled in
  // instead of flashing "unavailable" and then switching. Reset when the house changes.
  useEffect(() => {
    setPhone(null); setWa(null); setLoaded(false);
    if (!signedIn) return;
    let live = true;
    (async () => {
      const { data } = await (supabase as any).rpc("get_hostel_contacts", { _hostel_id: hostelId });
      if (!live) return;
      setPhone(data?.phone ?? null);
      setWa(data?.whatsapp ?? null);
      setLoaded(true);
    })();
    return () => { live = false; };
  }, [hostelId, signedIn]);

  const reached = async (method: "call" | "whatsapp") => {
    try { await logLandlordContact(hostelId, method); } catch { /* only students are logged; the call must still go through */ }
    onContacted?.(method);
  };

  const telNumber = formatKenyanPhone(phone);
  const waNumber = formatKenyanPhone(wa || whatsapp || phone);
  const anchorBase =
    "flex min-h-[48px] items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-medium transition-colors";

  if (!signedIn) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Contact landlord</DialogTitle>
            <DialogDescription>
              Sign in or create a free account to see the call and WhatsApp buttons for <strong>{hostelTitle}</strong>. It takes under a minute.
            </DialogDescription>
          </DialogHeader>
          <Link to="/auth" className={`${anchorBase} bg-gradient-primary text-primary-foreground shadow-md hover:opacity-95`}>Sign in or create account</Link>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Contact landlord</DialogTitle>
          <DialogDescription>
            Call or message the landlord about <strong>{hostelTitle}</strong>.{canReserve && <> After you have spoken, come back to this page and confirm it to unlock <strong>{isHostel ? "Reserve a place" : "Request to Reserve This House"}</strong>.</>}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          {telNumber && (
            <a
              href={`tel:+${telNumber}`}
              target="_self"
              onClick={() => { void reached("call"); }}
              className={`${anchorBase} bg-gradient-primary text-primary-foreground shadow-md hover:opacity-95`}
            >
              <Phone className="h-4 w-4" />Call Landlord
            </a>
          )}
          {waNumber && (
            <a
              href={`https://wa.me/${waNumber}?text=${whatsappText(hostelTitle, hostelId)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => { void reached("whatsapp"); }}
              className={`${anchorBase} border border-input bg-background text-foreground hover:bg-accent`}
            >
              <MessageCircle className="h-4 w-4" />WhatsApp Landlord
            </a>
          )}
          {!telNumber && !waNumber && !loaded && (
            <div className="grid gap-2" aria-busy="true">
              <div className="h-12 animate-pulse rounded-md bg-muted" />
              <div className="h-12 animate-pulse rounded-md bg-muted" />
            </div>
          )}
          {!telNumber && !waNumber && loaded && (
            <p className="text-xs text-destructive">Landlord contact unavailable.</p>
          )}
        </div>

        {(telNumber || waNumber) && (
          <div className="mt-3 rounded-md bg-muted/50 px-3 py-2 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Landlord number{phone && wa && phone !== wa ? "s" : ""}</p>
            {phone && <p className="mt-0.5 select-all tracking-wide">Call: {displayKenyanPhone(phone)}</p>}
            {(wa || whatsapp) && (wa || whatsapp) !== phone && <p className="mt-0.5 select-all tracking-wide">WhatsApp: {displayKenyanPhone(wa || whatsapp)}</p>}
            <p className="mt-1">Tap to copy if the buttons above don't open on your device.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
