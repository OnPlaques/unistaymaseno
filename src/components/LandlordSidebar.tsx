import { useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard, Building2, Inbox, LifeBuoy, Plus, Home, LogOut, Menu, ShieldCheck, ShieldAlert,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

export type LandlordTab = "overview" | "properties" | "requests" | "help";

export const LANDLORD_TITLES: Record<LandlordTab, string> = {
  overview: "Overview",
  properties: "My properties",
  requests: "Requests",
  help: "Help",
};

type CountKey = "requests";

const GROUPS: { heading?: string; items: { id: LandlordTab; icon: typeof Home; countKey?: CountKey }[] }[] = [
  { items: [{ id: "overview", icon: LayoutDashboard }] },
  { heading: "Manage", items: [
    { id: "properties", icon: Building2 },
    { id: "requests", icon: Inbox, countKey: "requests" },
  ] },
  { heading: "Support", items: [{ id: "help", icon: LifeBuoy }] },
];

interface Props {
  active: LandlordTab;
  onSelect: (t: LandlordTab) => void;
  counts: Partial<Record<CountKey, number>>;
  displayName: string;
  /** Shown only when the account has no name. */
  email?: string;
  /** null while the profile is still loading. */
  verified: boolean | null;
  onAddHouse: () => void;
  onAddHostel: () => void;
  onSignOut: () => void;
}

const Body = ({ active, onSelect, counts, displayName, email, verified, onAddHouse, onAddHostel, onSignOut }: Props) => (
  <div className="flex h-full flex-col bg-[#0f2740] text-white">
    <Link to="/" className="flex items-center gap-2 px-6 pb-4 pt-6">
      <span className="text-xl font-extrabold tracking-tight">Uni<span className="text-amber-400">Stay</span></span>
    </Link>

    <div className="space-y-2 px-4 pb-4">
      <button type="button" onClick={onAddHouse} className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-amber-600"><Plus className="h-4 w-4" />Add property</button>
      <button type="button" onClick={onAddHostel} className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"><Building2 className="h-4 w-4" />List a hostel</button>
    </div>

    <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4" aria-label="Landlord dashboard">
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
                    <span className="flex-1">{LANDLORD_TITLES[id]}</span>
                    {n > 0 && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">{n}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div>
        <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">Website</p>
        <ul className="space-y-0.5">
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
          <p className="flex items-center gap-1 text-xs text-white/50">{verified === null ? "Landlord" : verified ? <><ShieldCheck className="h-3 w-3 text-emerald-400" />Verified landlord</> : <><ShieldAlert className="h-3 w-3 text-amber-400" />Landlord, not verified</>}</p>
        </div>
        <button type="button" onClick={onSignOut} aria-label="Sign out" className="rounded-lg p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white">
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  </div>
);

export const LandlordSidebar = (props: Props) => {
  const [open, setOpen] = useState(false);
  const select = (t: LandlordTab) => { setOpen(false); props.onSelect(t); };
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 lg:block">
        <Body {...props} />
      </aside>

      <div className="sticky top-0 z-30 flex items-center gap-3 border-b bg-[#0f2740] px-4 py-3 text-white lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-white/10"><Menu className="h-5 w-5" /></button>
        <span className="flex-1 text-base font-bold">{LANDLORD_TITLES[props.active]}</span>
        {(props.counts.requests ?? 0) > 0 && (
          <button type="button" onClick={() => select("requests")} aria-label="Requests waiting" className="relative flex items-center gap-1.5 rounded-lg p-2 hover:bg-white/10">
            <Inbox className="h-5 w-5" />
            <span className="rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white">{props.counts.requests}</span>
          </button>
        )}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[290px] border-0 bg-[#0f2740] p-0 text-white [&>button]:text-white">
          <SheetTitle className="sr-only">Landlord menu</SheetTitle>
          <SheetDescription className="sr-only">Navigate your landlord dashboard</SheetDescription>
          <Body {...props} onSelect={select} onAddHouse={() => { setOpen(false); props.onAddHouse(); }} onAddHostel={() => { setOpen(false); props.onAddHostel(); }} />
        </SheetContent>
      </Sheet>
    </>
  );
};
