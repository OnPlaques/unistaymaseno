import { useEffect, useState } from "react";
import { Phone, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { markContacted } from "@/lib/reservations";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hostelId: string;
  hostelTitle: string;
  whatsapp: string | null;
  /** Fired the first time the modal opens for this hostel. Used by callers to
   *  unlock the "Request to Reserve" button. */
  onContacted?: () => void;
};

/**
 * Contact Landlord modal. Only shows once the caller has verified the student
 * is premium — no gating here. Fetches the landlord phone through the
 * server-side security-definer RPC so the raw number never leaks in list APIs.
 */
export const BookingRequestModal = ({ open, onOpenChange, hostelId, hostelTitle, whatsapp, onContacted }: Props) => {
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data } = await (supabase as any).rpc("get_hostel_landlord_phone", { _hostel_id: hostelId });
      setPhone(data ?? null);
    })();
    markContacted(hostelId);
    onContacted?.();
  }, [open, hostelId, onContacted]);

  const msg = encodeURIComponent(
    `Hi, I am interested in your hostel ${hostelTitle} listed on UNISTAY. Is it still available?`
  );
  const waNumber = (whatsapp ?? phone ?? "").replace(/[^\d]/g, "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Contact landlord</DialogTitle>
          <DialogDescription>
            Reach out about <strong>{hostelTitle}</strong>. Once you've agreed, come back
            and tap <strong>Request to Reserve This House</strong>.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Button asChild className="bg-gradient-primary" disabled={!phone}>
            <a href={phone ? `tel:${phone}` : "#"}>
              <Phone className="mr-2 h-4 w-4" />Call Landlord
            </a>
          </Button>
          <Button
            variant="outline"
            disabled={!waNumber}
            onClick={() => {
              if (!waNumber) return;
              const url = `https://wa.me/${waNumber}?text=${msg}`;
              try { (window.top ?? window).location.href = url; }
              catch { window.location.href = url; }
            }}
          >
            <MessageCircle className="mr-2 h-4 w-4" />WhatsApp Landlord
          </Button>
        </div>
        {!phone && !waNumber && (
          <p className="text-xs text-destructive">Landlord contact unavailable.</p>
        )}
      </DialogContent>
    </Dialog>
  );
};
