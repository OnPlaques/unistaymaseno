import { useEffect, useState } from "react";
import { Bell, AlertTriangle, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type AdminNotification = {
  id: string;
  title: string;
  message: string;
  type: "info" | "warning" | "danger";
  link: string | null;
  read: boolean;
  created_at: string;
};

interface Props {
  onOpenLink?: (link: string) => void;
}

export const AdminNotificationsBell = ({ onOpenLink }: Props) => {
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [open, setOpen] = useState(false);

  const load = async () => {
    const { data } = await (supabase as any)
      .from("admin_notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    setItems((data as AdminNotification[]) ?? []);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-notifications")
      .on("postgres_changes", { event: "*", schema: "public", table: "admin_notifications" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  const unread = items.filter(n => !n.read).length;

  const markRead = async (id: string) => {
    await (supabase as any).from("admin_notifications").update({ read: true }).eq("id", id);
    load();
  };

  const handleClick = async (n: AdminNotification) => {
    if (!n.read) await markRead(n.id);
    if (n.link && onOpenLink) {
      onOpenLink(n.link);
      setOpen(false);
    }
  };

  const styles = (t: string) => {
    if (t === "warning") return "bg-warning/10 border-l-4 border-warning";
    if (t === "danger") return "bg-destructive/10 border-l-4 border-destructive";
    return "bg-primary/5 border-l-4 border-primary";
  };

  const Icon = ({ type }: { type: string }) =>
    type === "warning" ? <AlertTriangle className="h-4 w-4 text-warning" /> :
    type === "danger" ? <AlertTriangle className="h-4 w-4 text-destructive" /> :
    <Info className="h-4 w-4 text-primary" />;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Admin notifications">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <div className="flex items-center justify-between border-b p-3">
          <span className="text-sm font-semibold">Admin notifications</span>
          {unread > 0 && (
            <button
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={async () => { await (supabase as any).from("admin_notifications").update({ read: true }).eq("read", false); load(); }}
            >Mark all read</button>
          )}
        </div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground">No notifications</div>
          ) : items.map(n => (
            <button
              key={n.id}
              onClick={() => handleClick(n)}
              className={`flex w-full gap-2 border-b p-3 text-left text-sm hover:bg-muted/50 ${styles(n.type)} ${!n.read ? "font-medium" : ""}`}
            >
              <Icon type={n.type} />
              <div className="flex-1 min-w-0">
                <div className="truncate">{n.title}</div>
                <div className="text-xs text-muted-foreground line-clamp-2">{n.message}</div>
                <div className="mt-1 text-[10px] text-muted-foreground">{new Date(n.created_at).toLocaleString()}</div>
              </div>
              {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
