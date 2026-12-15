import { memo } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { hostelQuery } from "@/lib/hostelQueries";
import { prefetchRoute } from "@/lib/routes";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, ShieldCheck, Star, Phone } from "lucide-react";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { FavoriteButton } from "@/components/FavoriteButton";
import { WaitingListButton } from "@/components/WaitingListButton";
import { PhotoCarousel } from "@/components/PhotoCarousel";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"] & { is_full?: boolean | null };

const statusStyles: Record<string, string> = {
  available: "bg-success text-success-foreground",
  reserved: "bg-warning text-warning-foreground",
  booked: "bg-destructive text-destructive-foreground",
};

const statusLabel: Record<string, string> = {
  available: "Available",
  reserved: "Reserved",
  booked: "Fully Booked",
};

const HostelCardImpl = ({ h, rating, compact = false }: { h: Hostel; rating?: { avg: number; count: number }; compact?: boolean }) => {
  const queryClient = useQueryClient();
  const isFull = !!h.is_full || h.status === "booked";
  const isReserved = h.status === "reserved" && !isFull;
  const isAvailable = h.status === "available" && !isFull;

  const body = (
    <Card className={`group overflow-hidden border-0 shadow-card transition-base ${isFull ? "opacity-60" : "hover:-translate-y-1 hover:shadow-glow"}`}>
      {isFull && (
        <div className="bg-destructive py-1.5 text-center text-xs font-bold uppercase tracking-wider text-destructive-foreground">
          Currently Full
        </div>
      )}
      <div className={`relative overflow-hidden bg-muted ${compact ? "aspect-[4/3] sm:aspect-[16/9]" : "aspect-[4/3]"}`}>
        <PhotoCarousel photos={(h.photos ?? []).slice(0, 8)} alt={h.title} muted={isFull} className="h-full w-full" />
        {!isFull && (
          <Badge className={`pointer-events-none absolute top-3 ${compact ? "left-2 top-2 sm:left-3 sm:top-3" : "left-3"} ${statusStyles[h.status]}`}>
            {statusLabel[h.status] ?? h.status}
          </Badge>
        )}
        {h.verified && (
          <Badge className={`pointer-events-none absolute gap-1 bg-primary text-primary-foreground ${compact ? "left-2 top-9 sm:left-auto sm:right-14 sm:top-3" : "right-14 top-3"}`}>
            <ShieldCheck className="h-3 w-3" />Verified
          </Badge>
        )}
        <FavoriteButton hostelId={h.id} className="absolute right-3 top-3" />
      </div>
      <div className={compact ? "space-y-1 p-2.5 sm:space-y-1.5 sm:p-3" : "space-y-2 p-4"}>
        <h3 className={`line-clamp-1 font-bold ${compact ? "text-sm sm:text-base" : ""}`}>{h.title}</h3>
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
        {!compact && h.amenities?.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {h.amenities.slice(0, 4).map((a) => (
              <span key={a} className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-secondary-foreground">
                {a}
              </span>
            ))}
            {h.amenities.length > 4 && (
              <span className="text-[10px] text-muted-foreground">+{h.amenities.length - 4} more</span>
            )}
          </div>
        )}
        {!compact && (h as any).listing_kind === "hostel" && (
          <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-bold uppercase tracking-wider text-primary">Hostel</span>
            {(h as any).distance_from_campus_m ? <span>{(h as any).distance_from_campus_m >= 1000 ? `${((h as any).distance_from_campus_m / 1000).toFixed(1)} km` : `${(h as any).distance_from_campus_m} m`} from campus</span> : null}
            <span>{(h as any).gender_policy === "mixed" ? "Girls and boys rooms" : (h as any).gender_policy === "female" ? "Girls only" : (h as any).gender_policy === "male" ? "Boys only" : ""}</span>
          </p>
        )}
        <div className="flex items-baseline justify-between gap-2 pt-1">
          <p className="text-sm font-bold text-primary">
            {(h as any).listing_kind === "hostel" && <span className="mr-1 text-[11px] font-medium text-muted-foreground">from</span>}{formatKES(Number(h.rent))}
            <span className="ml-1 text-[11px] font-medium text-muted-foreground">
              {(h as any).listing_kind === "hostel" ? " each" : ""}/{h.billing_period === "semester" ? "sem" : "mo"}
            </span>
          </p>
          {!compact && h.deposit != null && (h as any).listing_kind !== "hostel" && (
            <p className="text-[11px] text-muted-foreground">
              Move-in {formatKES(Number(h.rent) + Number(h.deposit))}
            </p>
          )}
        </div>
        {!compact && <Badge variant="outline" className="w-fit text-[10px] uppercase tracking-wider">
          {h.billing_period === "semester" ? "Per Semester" : "Monthly"}
        </Badge>}

        {isFull && (
          <Button disabled className="mt-2 w-full" variant="secondary">Not Available</Button>
        )}
        {isReserved && (
          <div className="mt-2 space-y-2">
            <p className="rounded-md bg-warning/10 px-2 py-1.5 text-[11px] text-warning-foreground">
              This house has a pending reservation. Join the waiting list in case it becomes available.
            </p>
            <WaitingListButton hostelId={h.id} className="w-full" />
          </div>
        )}
        {isAvailable && (
          <Button size="sm" className="mt-2 h-8 w-full bg-gradient-primary text-xs [@media(pointer:coarse)]:min-h-9">
            <Phone className="mr-1.5 h-3 w-3" />Contact Landlord
          </Button>
        )}
      </div>
    </Card>
  );

  // Fully-booked cards aren't clickable. Reserved & available link to detail.
  if (isFull) return body;
  const warm = () => {
    prefetchRoute(`/hostels/${h.id}`);
    queryClient.prefetchQuery(hostelQuery(h.id));
  };
  return (
    <Link to={`/hostels/${h.id}`} onPointerEnter={warm} onTouchStart={warm} onFocus={warm} className="block">
      {body}
    </Link>
  );
};

export const HostelCard = memo(HostelCardImpl);
