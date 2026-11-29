import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Notification = {
  id: string;
  title: string | null;
  body: string;
  link: string | null;
  read: boolean;
  created_at: string;
};

const fetchNotifications = async (userId: string): Promise<Notification[]> => {
  const { data } = await (supabase as any)
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data as Notification[]) ?? [];
};

export const NotificationsBell = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const key = ["notifications", user?.id] as const;

  // Cached: opening the popover shows data instantly, and it refreshes quietly in the background.
  const { data: items = [] } = useQuery({
    queryKey: key,
    queryFn: () => fetchNotifications(user!.id),
    enabled: !!user,
    staleTime: 30_000,
  });

  // Live updates just refresh the cache; no component re-fetches on its own.
  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`notif-${user.id}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => queryClient.invalidateQueries({ queryKey: ["notifications", user.id] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id, queryClient]);

  const unread = useMemo(() => items.filter(n => !n.read).length, [items]);

  const markAllRead = async () => {
    if (!user) return;
    // Optimistic: the badge clears immediately.
    queryClient.setQueryData<Notification[]>(key, (old) => (old ?? []).map(n => ({ ...n, read: true })));
    await (supabase as any).from("notifications").update({ read: true }).eq("user_id", user.id).eq("read", false);
  };

  if (!user) return null;

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o && unread) markAllRead(); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b p-3 text-sm font-semibold">Notifications</div>
        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No notifications</div>
          ) : items.map(n => (
            <a key={n.id} href={n.link ?? "#"} className={`block border-b px-3 py-2 text-sm hover:bg-muted ${!n.read ? "bg-primary/5" : ""}`}>
              {n.title && <div className="font-medium">{n.title}</div>}
              <div className="text-muted-foreground">{n.body}</div>
              <div className="mt-0.5 text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</div>
            </a>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
