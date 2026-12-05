import { useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard, CalendarCheck, Users, Bell, BellRing, History, UserCircle,
  Search, Home, LogOut, Menu,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export type StudentTab = "overview" | "reservations" | "roommates" | "notifications" | "alerts" | "activity" | "profile";

export const STUDENT_TITLES: Record<StudentTab, string> = {
  overview: "Overview",
  reservations: "Reservations",
  roommates: "Roommates",
  notifications: "Notifications",
  alerts: "House alerts",
  activity: "Activity",
  profile: "Profile",
};

type CountKey = "reservations" | "notifications" | "alerts";

const GROUPS: { heading?: string; items: { id: StudentTab; icon: typeof Home; countKey?: CountKey }[] }[] = [
  { items: [{ id: "overview", icon: LayoutDashboard }] },
  { heading: "My housing", items: [
    { id: "reservations", icon: CalendarCheck, countKey: "reservations" },
    { id: "roommates", icon: Users },
    { id: "alerts", icon: BellRing, countKey: "alerts" },
  ] },
  { heading: "Account", items: [
    { id: "notifications", icon: Bell, countKey: "notifications" },
    { id: "activity", icon: History },
    { id: "profile", icon: UserCircle },
  ] },
];

interface Props {
  active: StudentTab;
  onSelect: (t: StudentTab) => void;
  counts: Partial<Record<CountKey, number>>;
  displayName: string;
  /** Shown only when the account has no name. */
  email?: string;
  onSignOut: () => void;
}

const Body = ({ active, onSelect, counts, displayName, email, onSignOut }: Props) => (
  <div className="flex h-full flex-col bg-[#0f2740] text-white">
    <Link to="/" className="flex items-center gap-2 px-6 pb-4 pt-6">
      <span className="text-xl font-extrabold tracking-tight">Uni<span className="text-amber-400">Stay</span></span>
    </Link>

    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Student dashboard">
      {GROUPS.map((g, gi) => (
        <div key={gi}>
          {g.heading && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">{g.heading}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ id, icon: Icon, countKey }) => {
              const on = active === id;
              const n = countKey ? counts[countKey] ?? 0 : 0;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onSelect(id)}
                    aria-current={on ? "page" : undefined}
                    className={`group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${on ? "bg-amber-500/15 text-amber-400" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
                  >
                    {on && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r bg-amber-400" aria-hidden />}
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="flex-1">{STUDENT_TITLES[id]}</span>
                    {n > 0 && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">{n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div>
        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">Explore</p>
        <ul className="space-y-0.5">
          <li><Link to="/#accommodation" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"><Search className="h-[18px] w-[18px]" />Find a house</Link></li>
          <li><Link to="/" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white"><Home className="h-[18px] w-[18px]" />Back to website</Link></li>
        </ul>
      </div>
    </nav>

    <div className="border-t border-white/10 p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-sm font-bold text-white">
          {(displayName || email || "?").trim().charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          {displayName && <p className="truncate text-sm font-semibold">{displayName}</p>}
          {!displayName && email && <p className="truncate text-sm font-semibold">{email}</p>}
          <p className="text-xs text-white/50">Student</p>
        </div>
        <button type="button" onClick={onSignOut} aria-label="Sign out" className="rounded-lg p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  </div>
);

export const StudentSidebar = (props: Props) => {
  const [open, setOpen] = useState(false);
  const select = (t: StudentTab) => { setOpen(false); props.onSelect(t); };
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 lg:block">
        <Body {...props} />
      </aside>

      <div className="sticky top-0 z-30 flex items-center gap-3 border-b bg-[#0f2740] px-4 py-3 text-white lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-white/10"><Menu className="h-5 w-5" /></button>
        <span className="flex-1 text-base font-bold">{STUDENT_TITLES[props.active]}</span>
        {(props.counts.notifications ?? 0) > 0 && (
          <button type="button" onClick={() => select("notifications")} aria-label="Notifications" className="relative rounded-lg p-2 hover:bg-white/10">
            <Bell className="h-5 w-5" />
            <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-400" />
          </button>
        )}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[290px] border-0 bg-[#0f2740] p-0 text-white [&>button]:text-white">
          <SheetTitle className="sr-only">Student menu</SheetTitle>
          <SheetDescription className="sr-only">Navigate your student dashboard</SheetDescription>
          <Body {...props} onSelect={select} />
        </SheetContent>
      </Sheet>
    </>
  );
};
