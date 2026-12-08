import { useState } from "react";
import {
  LayoutDashboard, Building2, Flag, Home, Users, ShieldCheck, CalendarDays, Star,
  BarChart3, FileText, LogOut, Menu, Bot, BadgeCheck, DatabaseBackup,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export type AdminTab =
  | "overview" | "pending" | "verifications" | "flagged" | "hostels" | "users" | "roles"
  | "bookings" | "reviews" | "analytics" | "reports" | "assistant" | "backups";

export const ADMIN_TITLES: Record<AdminTab, string> = {
  overview: "Overview",
  pending: "Pending hostels",
  verifications: "Verification requests",
  flagged: "Flagged landlords",
  hostels: "All hostels",
  users: "All users",
  roles: "User roles",
  bookings: "Reservations",
  reviews: "Reviews",
  analytics: "Analytics",
  reports: "Reports",
  assistant: "Assistant",
  backups: "Backups",
};

const GROUPS: { heading?: string; items: { id: AdminTab; icon: typeof Home; countKey?: "pending" | "verifications" | "flagged" | "bookings" }[] }[] = [
  { items: [{ id: "overview", icon: LayoutDashboard }] },
  { heading: "Needs action", items: [
    { id: "pending", icon: Building2, countKey: "pending" },
    { id: "verifications", icon: BadgeCheck, countKey: "verifications" },
    { id: "flagged", icon: Flag, countKey: "flagged" },
  ] },
  { heading: "Manage", items: [
    { id: "hostels", icon: Home },
    { id: "users", icon: Users },
    { id: "roles", icon: ShieldCheck },
  ] },
  { heading: "Activity", items: [
    { id: "bookings", icon: CalendarDays, countKey: "bookings" },
    { id: "reviews", icon: Star },
  ] },
  { heading: "Insights", items: [
    { id: "analytics", icon: BarChart3 },
    { id: "reports", icon: FileText },
    { id: "assistant", icon: Bot },
    { id: "backups", icon: DatabaseBackup },
  ] },
];

interface NavProps {
  tab: AdminTab;
  onSelect: (t: AdminTab) => void;
  counts: { pending: number; verifications: number; flagged: number; bookings: number };
  email?: string | null;
  name: string;
  onSignOut: () => void;
}

const SidebarBody = ({ tab, onSelect, counts, email, name, onSignOut }: NavProps) => (
  <div className="flex h-full flex-col gap-5 bg-[#0f2740] px-4 py-5 text-white">
    <div className="flex items-center gap-3 px-1.5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 11l9-7 9 7" stroke="#f59e0b" /><path d="M6 11v4a6 6 0 0 0 12 0v-4" stroke="#0f2740" />
        </svg>
      </div>
      <div className="leading-none">
        <div className="text-[19px] font-extrabold tracking-tight">Uni<span className="text-amber-400">Stay</span></div>
        <div className="mt-1 text-[11px] font-bold tracking-[0.16em] text-[#7f93ad]">ADMIN</div>
      </div>
    </div>

    <nav aria-label="Admin sections" className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
      {GROUPS.map((g, gi) => (
        <div key={gi} className="flex flex-col gap-0.5">
          {g.heading && <div className="mx-3.5 mb-1.5 mt-4 text-[11px] font-bold tracking-[0.14em] text-[#6f84a1]">{g.heading.toUpperCase()}</div>}
          {g.items.map(({ id, icon: Icon, countKey }) => {
            const on = tab === id;
            const count = countKey ? counts[countKey] : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-current={on ? "page" : undefined}
                className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-left text-sm font-semibold transition-colors ${
                  on ? "bg-amber-500/15 text-amber-400" : "text-[#b4c3d8] hover:bg-white/5 hover:text-white"
                }`}
              >
                {on && <span className="absolute -left-4 bottom-2.5 top-2.5 w-1 rounded-r bg-amber-500" />}
                <Icon className="h-5 w-5 shrink-0" />
                <span>{ADMIN_TITLES[id]}</span>
                {count > 0 && (
                  <span className="ml-auto flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-extrabold text-[#0f2740]">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>

    <div className="flex items-center gap-3 rounded-2xl bg-white/5 p-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 font-extrabold text-[#0f2740]">
        {(name || email || "A").charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-bold">{name || "Admin"}</div>
        <div className="truncate text-xs text-[#8fa3bd]">{email}</div>
      </div>
      <button type="button" aria-label="Sign out" onClick={onSignOut} className="flex h-11 w-11 items-center justify-center rounded-lg text-[#8fa3bd] hover:bg-white/10 hover:text-white">
        <LogOut className="h-5 w-5" />
      </button>
    </div>
  </div>
);

/** Fixed sidebar on desktop; menu button + slide-in drawer on phones. */
export const AdminSidebar = (props: NavProps) => {
  const [open, setOpen] = useState(false);
  const select = (t: AdminTab) => { props.onSelect(t); setOpen(false); };
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[280px] shrink-0 lg:block">
        <SidebarBody {...props} />
      </aside>

      <header className="sticky top-0 z-30 flex items-center gap-3 bg-[#0f2740] px-4 py-3 lg:hidden">
        <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
          <Menu className="h-5 w-5" />
        </button>
        <div className="text-lg font-extrabold tracking-tight text-white">Uni<span className="text-amber-400">Stay</span> <span className="ml-1 text-[11px] font-bold tracking-[0.16em] text-[#7f93ad]">ADMIN</span></div>
        <div className="ml-auto text-sm font-semibold text-[#b4c3d8]">{ADMIN_TITLES[props.tab]}</div>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[300px] border-0 bg-[#0f2740] p-0 text-white [&>button]:text-white">
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <SheetDescription className="sr-only">Switch between admin sections</SheetDescription>
          <SidebarBody {...props} onSelect={select} />
        </SheetContent>
      </Sheet>
    </>
  );
};
