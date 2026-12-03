import { useMemo } from "react";
import { ArrowRight, Check, X, Flag, Users, CalendarDays, Building2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { HostelPhoto } from "@/components/HostelPhoto";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { AdminTab } from "@/components/AdminSidebar";

interface OverviewProps {
  firstName: string;
  hostels: any[];
  users: any[];
  reviews: any[];
  bookings: any[];
  chartData: { month: string; submitted: number }[];
  landlordName: (id: string) => string;
  onGo: (t: AdminTab) => void;
  onApprove: (id: string) => void;
  onReject: (h: any) => void;
}

const ago = (iso?: string) => {
  if (!iso) return "";
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hours ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "Yesterday" : `${d} days ago`;
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const StatTile = ({ icon, tint, label, value, note }: { icon: React.ReactNode; tint: string; label: string; value: number; note?: string }) => (
  <div className="rounded-2xl border border-[#e7e9f1] bg-white p-5">
    <div className="flex items-center justify-between">
      <span className="text-[13px] font-semibold text-[#667085]">{label}</span>
      <span className={`flex h-[34px] w-[34px] items-center justify-center rounded-[10px] ${tint}`}>{icon}</span>
    </div>
    <div className="mt-2 text-[34px] font-extrabold leading-none tracking-tight">{value}</div>
    {note && <div className="mt-1.5 text-xs font-semibold text-[#667085]">{note}</div>}
  </div>
);

export const AdminOverview = ({ firstName, hostels, users, reviews, bookings, chartData, landlordName, onGo, onApprove, onReject }: OverviewProps) => {
  const pending = useMemo(() => hostels.filter(h => h.approval_status === "pending"), [hostels]);
  const live = hostels.filter(h => h.approval_status === "approved").length;
  const flagged = users.filter(u => u.flagged && u.roles?.includes("landlord")).length;
  const openRes = bookings.filter((b: any) => b.status === "active" || b.status === "pending").length;
  const oldest = pending.length ? Math.max(...pending.map(h => Math.floor((Date.now() - new Date(h.created_at).getTime()) / 86400000))) : 0;

  const activity = useMemo(() => {
    const ev: { at: string; dot: string; text: React.ReactNode }[] = [];
    hostels.slice(0, 20).forEach(h => ev.push({ at: h.created_at, dot: "bg-amber-500", text: <><b>{landlordName(h.landlord_id)}</b> submitted <b>{h.title}</b></> }));
    users.slice(0, 20).forEach(u => ev.push({ at: u.created_at, dot: "bg-[#5b12d8]", text: <><b>{u.full_name || "A new user"}</b> joined UniStay</> }));
    reviews.slice(0, 20).forEach((r: any) => ev.push({ at: r.created_at, dot: "bg-emerald-600", text: <>New {r.rating ?? ""}-star review</> }));
    bookings.slice(0, 20).forEach((b: any) => ev.push({ at: b.created_at, dot: "bg-[#5b12d8]", text: <>A room was reserved</> }));
    return ev.filter(e => e.at).sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 6);
  }, [hostels, users, reviews, bookings, landlordName]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-[28px] font-extrabold tracking-tight sm:text-3xl">{greeting()}{firstName ? `, ${firstName}` : ""} 👋</h2>
        <p className="mt-1.5 text-sm text-[#667085]">Here is what needs you on UniStay today.</p>
      </div>

      {pending.length > 0 ? (
        <section aria-label="Needs attention" className="flex flex-wrap items-center gap-5 rounded-[20px] bg-gradient-to-br from-[#5b12d8] via-[#7a2cf0] to-[#8b45f5] p-6 text-white shadow-[0_14px_32px_rgba(91,18,216,0.25)]">
          <div className="min-w-[260px] flex-1">
            <div className="text-xs font-bold tracking-[0.14em] opacity-80">NEEDS YOUR ATTENTION</div>
            <div className="mt-1.5 text-2xl font-extrabold tracking-tight">{pending.length} {pending.length === 1 ? "hostel is" : "hostels are"} waiting for approval</div>
            <div className="mt-1 text-sm opacity-85">{oldest > 0 ? `The oldest has been waiting ${oldest} ${oldest === 1 ? "day" : "days"}. ` : ""}Landlords are notified as soon as you decide.</div>
          </div>
          <button type="button" onClick={() => onGo("pending")} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-extrabold text-[#1b1203] hover:bg-amber-400">
            Review now <ArrowRight className="h-[18px] w-[18px]" />
          </button>
        </section>
      ) : (
        <section aria-label="All clear" className="rounded-[20px] border border-[#e7e9f1] bg-white p-6">
          <div className="text-lg font-extrabold">You are all caught up</div>
          <div className="mt-1 text-sm text-[#667085]">No hostels are waiting for approval.</div>
        </section>
      )}

      <section aria-label="Key numbers" className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-4">
        <StatTile icon={<Check className="h-[18px] w-[18px]" />} tint="bg-emerald-50 text-emerald-700" label="Live listings" value={live} />
        <StatTile icon={<Users className="h-[18px] w-[18px]" />} tint="bg-violet-50 text-[#5b12d8]" label="Students and landlords" value={users.length} />
        <StatTile icon={<CalendarDays className="h-[18px] w-[18px]" />} tint="bg-amber-50 text-amber-800" label="Open reservations" value={openRes} />
        <StatTile icon={<Flag className="h-[18px] w-[18px]" />} tint="bg-red-50 text-red-700" label="Flagged landlords" value={flagged} note={flagged ? "Check ID details" : undefined} />
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <section aria-label="Approval queue" className="min-w-0 flex-[2_1_520px] overflow-hidden rounded-[18px] border border-[#e7e9f1] bg-white">
          <div className="flex items-center gap-2.5 border-b border-[#eef0f6] px-[22px] py-[18px]">
            <h3 className="text-[17px] font-extrabold">Approval queue</h3>
            <button type="button" onClick={() => onGo("pending")} className="ml-auto min-h-11 text-[13px] font-bold text-[#5b12d8]">See all</button>
          </div>
          {pending.length === 0 && <div className="px-[22px] py-10 text-center text-sm text-[#667085]">Nothing to review right now.</div>}
          {pending.slice(0, 3).map(h => (
            <div key={h.id} className="flex flex-wrap items-center gap-3.5 border-b border-[#f0f1f7] px-[22px] py-3.5 last:border-0 hover:bg-[#fafaff]">
              <div className="h-[68px] w-[68px] shrink-0 overflow-hidden rounded-[14px] bg-gradient-to-br from-violet-200 to-amber-100">
                {h.photos?.[0] ? <HostelPhoto src={h.photos[0]} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-[#7a2cf0]"><Building2 className="h-6 w-6" /></div>}
              </div>
              <div className="min-w-[160px] flex-1">
                <div className="truncate text-[15px] font-bold">{h.title}</div>
                <div className="mt-0.5 text-[13px] text-[#667085]">{campusLabel(h.campus)} · {formatKES(h.rent)} per {h.billing_period === "semester" ? "semester" : "month"}</div>
                <div className="mt-0.5 text-xs text-[#98a2b3]">by {landlordName(h.landlord_id)} · {ago(h.created_at)}</div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => onReject(h)} className="inline-flex min-h-11 items-center gap-1 rounded-[10px] border border-[#e1e4ee] bg-white px-4 text-[13px] font-bold text-red-700"><X className="h-4 w-4" />Reject</button>
                <button type="button" onClick={() => onApprove(h.id)} className="inline-flex min-h-11 items-center gap-1 rounded-[10px] bg-[#5b12d8] px-[18px] text-[13px] font-bold text-white"><Check className="h-4 w-4" />Approve</button>
              </div>
            </div>
          ))}
        </section>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
          <section aria-label="Listings submitted" className="rounded-[18px] border border-[#e7e9f1] bg-white p-[18px_22px]">
            <div className="flex items-baseline gap-2"><h3 className="text-[17px] font-extrabold">Listings submitted</h3><span className="text-xs text-[#98a2b3]">last 6 months</span></div>
            <div className="mt-3 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef0f6" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={24} />
                  <RTooltip cursor={{ fill: "#f3eefe" }} />
                  <Bar dataKey="submitted" fill="#5b12d8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section aria-label="Recent activity" className="rounded-[18px] border border-[#e7e9f1] bg-white p-[18px_22px]">
            <h3 className="mb-3.5 text-[17px] font-extrabold">Recent activity</h3>
            {activity.length === 0 && <div className="text-sm text-[#667085]">Nothing yet.</div>}
            <ul className="flex flex-col gap-3.5">
              {activity.map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${e.dot}`} />
                  <div className="text-sm leading-snug">{e.text}<div className="text-xs text-[#98a2b3]">{ago(e.at)}</div></div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
