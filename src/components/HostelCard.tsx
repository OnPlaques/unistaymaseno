import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, ShieldCheck, Star } from "lucide-react";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { HostelPhoto } from "@/components/HostelPhoto";
import { FavoriteButton } from "@/components/FavoriteButton";
import { LockedField } from "@/components/LockedField";
import { useAuth } from "@/contexts/AuthContext";
import { usePremium } from "@/hooks/usePremium";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"] & { is_full?: boolean | null };

const statusStyles: Record<string, string> = {
  available: "bg-success text-success-foreground",
  reserved: "bg-warning text-warning-foreground",
  booked: "bg-destructive text-destructive-foreground",
};

export const HostelCard = ({ h, rating }: { h: Hostel; rating?: { avg: number; count: number } }) => {
  const total = Number(h.rent) + Number(h.deposit ?? 0);
  const isFull = !!h.is_full;
  const { role } = useAuth();
  const { isPremium } = usePremium();
  // Only free students see the blur; guests, landlords, and admins see prices normally.
  const lockRent = role === "student" && !isPremium;

  const body = (
    <Card className={`group overflow-hidden border-0 shadow-card transition-base ${isFull ? "opacity-60" : "hover:-translate-y-1 hover:shadow-glow"}`}>
      {isFull && (
        <div className="bg-destructive py-1.5 text-center text-xs font-bold uppercase tracking-wider text-destructive-foreground">
          Currently Full
        </div>
      )}
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {h.photos?.[0] ? (
          <HostelPhoto src={h.photos[0]} alt={h.title} loading="lazy" className={`h-full w-full object-cover transition-base ${isFull ? "grayscale" : "group-hover:scale-105"}`} />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-soft text-muted-foreground">No photo</div>
        )}
        {!isFull && <Badge className={`absolute left-3 top-3 capitalize ${statusStyles[h.status]}`}>{h.status}</Badge>}
        {h.verified && (
          <Badge className="absolute right-14 top-3 gap-1 bg-primary text-primary-foreground">
            <ShieldCheck className="h-3 w-3" />Verified
          </Badge>
        )}
        <FavoriteButton hostelId={h.id} className="absolute right-3 top-3" />
      </div>
      <div className="space-y-2 p-4">
        <h3 className="line-clamp-1 font-bold">{h.title}</h3>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" />{campusLabel(h.campus)}
        </p>
        <div className="text-xs">
          {rating && rating.count > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              {rating.avg.toFixed(1)} <span className="text-muted-foreground">({rating.count} review{rating.count === 1 ? "" : "s"})</span>
            </span>
          ) : (
            <span className="text-muted-foreground">No reviews yet</span>
          )}
        </div>
        <div className="flex items-end justify-between pt-1">
          <div>
            <div className="text-lg font-extrabold text-primary">
        <div className="flex items-end justify-between pt-1">
          <div>
            {lockRent ? (
              <LockedField label="Unlock rent" className="mb-1">
                <span className="text-lg font-extrabold text-primary">{formatKES(Number(h.rent))}</span>
              </LockedField>
            ) : (
              <div className="text-lg font-extrabold text-primary">
                {formatKES(Number(h.rent))}
                <span className="ml-1 text-xs font-semibold text-muted-foreground">
                  /{h.billing_period === "semester" ? "semester" : "month"}
                </span>
              </div>
            )}
            <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {h.billing_period === "semester" ? "Billed per semester" : "Billed monthly"}
            </div>
          </div>
          {!lockRent && (
            <div className="rounded-lg bg-secondary px-2.5 py-1 text-right">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Move-in</div>
              <div className="text-sm font-bold">{formatKES(total)}</div>
            </div>
          )}
        </div>
        {isFull && (
          <Button disabled className="mt-2 w-full" variant="secondary">Not Available</Button>
        )}
      </div>
    </Card>
  );

  if (isFull) return body;
  return <Link to={`/hostels/${h.id}`}>{body}</Link>;
};
