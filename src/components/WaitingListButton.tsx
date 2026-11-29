import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const isStudent = !!user && role === "student";
  const key = ["waiting_list", user?.id] as const;

  // One request for the whole page instead of one per card.
  const { data: listed, isSuccess } = useQuery({
    queryKey: key,
    enabled: isStudent,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("waiting_list" as any).select("hostel_id").eq("student_id", user!.id);
      return new Set<string>(((data as any[]) ?? []).map((r) => r.hostel_id as string));
    },
  });
  const onList = !!listed?.has(hostelId);
  const loaded = !isStudent || isSuccess;
  const setOnList = (value: boolean) =>
    queryClient.setQueryData<Set<string>>(key, (old) => {
      const next = new Set(old ?? []);
      if (value) next.add(hostelId); else next.delete(hostelId);
      return next;
    });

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

  if (!loaded) return <Skeleton className={`h-9 w-36 rounded-md ${className}`} aria-hidden />;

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
