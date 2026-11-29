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
import { HostelPhoto } from "@/components/HostelPhoto";
import { FavoriteButton } from "@/components/FavoriteButton";
import { WaitingListButton } from "@/components/WaitingListButton";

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

const HostelCardImpl = ({ h, rating }: { h: Hostel; rating?: { avg: number; count: number } }) => {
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
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {h.photos?.[0] ? (
          <HostelPhoto src={h.photos[0]} alt={h.title} loading="lazy" width={400} height={300} className={`h-full w-full object-cover transition-base ${isFull ? "grayscale" : "group-hover:scale-105"}`} />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-soft text-muted-foreground">No photo</div>
        )}
        {!isFull && (
          <Badge className={`absolute left-3 top-3 ${statusStyles[h.status]}`}>
            {statusLabel[h.status] ?? h.status}
          </Badge>
        )}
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
        {h.amenities?.length > 0 && (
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
        <div className="flex items-baseline justify-between gap-2 pt-1">
          <p className="text-sm font-bold text-primary">
            {formatKES(Number(h.rent))}
            <span className="ml-1 text-[11px] font-medium text-muted-foreground">
              /{h.billing_period === "semester" ? "sem" : "mo"}
            </span>
          </p>
          {h.deposit != null && (
            <p className="text-[11px] text-muted-foreground">
              Move-in {formatKES(Number(h.rent) + Number(h.deposit))}
            </p>
          )}
        </div>
        <Badge variant="outline" className="w-fit text-[10px] uppercase tracking-wider">
          {h.billing_period === "semester" ? "Per Semester" : "Monthly"}
        </Badge>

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
          <Button className="mt-2 w-full bg-gradient-primary">
            <Phone className="mr-1.5 h-3.5 w-3.5" />Contact Landlord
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
