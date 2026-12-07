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

// URL-encoded once — kept as a constant so the message stays byte-identical
// across renders and matches the spec exactly.
const WHATSAPP_MESSAGE =
  "Hi%2C%20I%20am%20interested%20in%20your%20hostel%20listed%20on%20UNISTAY.%20Is%20it%20still%20available%3F";

/**
 * Contact-Landlord modal. Uses real <a> anchors — never onClick/window.open —
 * so mobile Safari, Android Chrome and desktop browsers all launch the phone
 * dialer / WhatsApp app / web.whatsapp.com correctly.
 */
export const BookingRequestModal = ({ open, onOpenChange, hostelId, hostelTitle, whatsapp, isHostel, signedIn = true, canReserve = true, onContacted }: Props) => {
  const [phone, setPhone] = useState<string | null>(null);
  const [wa, setWa] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !signedIn) return;
    (async () => {
      const { data } = await (supabase as any).rpc("get_hostel_contacts", { _hostel_id: hostelId });
      setPhone(data?.phone ?? null);
      setWa(data?.whatsapp ?? null);
    })();
  }, [open, hostelId, signedIn]);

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
              href={`https://wa.me/${waNumber}?text=${WHATSAPP_MESSAGE}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => { void reached("whatsapp"); }}
              className={`${anchorBase} border border-input bg-background text-foreground hover:bg-accent`}
            >
              <MessageCircle className="h-4 w-4" />WhatsApp Landlord
            </a>
          )}
          {!telNumber && !waNumber && (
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
