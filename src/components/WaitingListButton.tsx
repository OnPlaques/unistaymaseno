import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { joinWaitingList, leaveWaitingList } from "@/lib/reservations";
import { toast } from "sonner";

/** Toggle button that adds/removes the current student from a hostel's waiting list. */
export const WaitingListButton = ({
  hostelId,
  className = "",
  size = "sm",
  onChange,
}: {
  hostelId: string;
  className?: string;
  size?: "sm" | "default";
  onChange?: (onList: boolean) => void;
}) => {
  const { user, role } = useAuth();
  const [onList, setOnList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user || role !== "student") { setLoaded(true); return; }
    (async () => {
      const { data } = await supabase
        .from("waiting_list" as any)
        .select("id")
        .eq("hostel_id", hostelId)
        .eq("student_id", user.id)
        .maybeSingle();
      setOnList(!!data);
      setLoaded(true);
    })();
  }, [user, role, hostelId]);

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { toast.error("Sign in to join the waiting list"); return; }
    if (role !== "student") { toast.error("Only students can join a waiting list"); return; }
    setBusy(true);
    try {
      if (onList) {
        const { error } = await leaveWaitingList(hostelId);
        if (error) throw error;
        setOnList(false);
        onChange?.(false);
        toast.success("Removed from waiting list");
      } else {
        const { error } = await joinWaitingList(hostelId);
        if (error) throw error;
        setOnList(true);
        onChange?.(true);
        toast.success("You are on the waiting list. We will notify you if it becomes available.");
      }
    } catch (err: any) {
      toast.error(err?.message ?? "Could not update waiting list");
    } finally {
      setBusy(false);
    }
  };

  if (!loaded) return null;

  return (
    <Button
      type="button"
      size={size}
      variant={onList ? "outline" : "default"}
      disabled={busy}
      onClick={toggle}
      className={`${onList ? "" : "bg-gradient-primary"} ${className}`}
    >
      {onList ? (
        <><Check className="mr-1.5 h-3.5 w-3.5" />On Waiting List</>
      ) : (
        <><Clock className="mr-1.5 h-3.5 w-3.5" />Join Waiting List</>
      )}
    </Button>
  );
};
