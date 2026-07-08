import { useEffect, useState } from "react";
import { Phone, MessageCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hostelId: string;
  hostelTitle: string;
  landlordId: string;
  studentId: string;
  whatsapp: string | null;
  onCreated?: () => void;
  onContact?: () => void;
};

export const BookingRequestModal = ({ open, onOpenChange, hostelId, hostelTitle, landlordId, studentId, whatsapp, onCreated, onContact }: Props) => {
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data } = await (supabase as any).rpc("get_hostel_landlord_phone", { _hostel_id: hostelId });
      setPhone(data ?? null);
      const { error } = await (supabase as any).from("booking_requests").upsert(
        { hostel_id: hostelId, student_id: studentId, landlord_id: landlordId, student_confirmed: false, status: "pending" },
        { onConflict: "hostel_id,student_id", ignoreDuplicates: true }
      );
      if (error && !/duplicate/i.test(error.message)) {
        toast.error(error.message);
      } else {
        onCreated?.();
      }
    })();
  }, [open, hostelId, studentId, landlordId, onCreated]);

  const msg = encodeURIComponent(`Hi, I am interested in your hostel ${hostelTitle} listed on UNISTAY. Is it still available?`);
  const waNumber = (whatsapp ?? phone ?? "").replace(/[^\d]/g, "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Contact landlord</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Reach out directly to discuss <strong>{hostelTitle}</strong>. Once you've agreed, come back and confirm.
        </p>
        <div className="grid gap-2">
          <Button asChild className="bg-gradient-primary" disabled={!phone}>
            <a href={phone ? `tel:${phone}` : "#"} onClick={() => onContact?.()}>
              <Phone className="mr-2 h-4 w-4" />Call Landlord
            </a>
          </Button>
          <Button
            variant="outline"
            disabled={!waNumber}
            onClick={() => {
              if (!waNumber) return;
              onContact?.();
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
