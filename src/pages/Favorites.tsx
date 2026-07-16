import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { HostelCard } from "@/components/HostelCard";
import { TeaserCard } from "@/components/TeaserCard";
import { HostelPhoto } from "@/components/HostelPhoto";
import { useFavorites } from "@/lib/favorites";
import { Heart, ArrowLeft, Trash2 } from "lucide-react";
import { campusLabel, formatKES } from "@/lib/unistay";
import { usePremium } from "@/hooks/usePremium";

type PublicHostel = any;

const Favorites = () => {
  const { user } = useAuth();
  const { isPremium, loading: premiumLoading } = usePremium();
  const { ids, loading: favLoading, toggle } = useFavorites();
  const [hostels, setHostels] = useState<PublicHostel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (favLoading || premiumLoading) return;
    const list = Array.from(ids);
    if (!list.length) { setHostels([]); setLoading(false); return; }
    (async () => {
      setLoading(true);
      const source = isPremium ? "hostels_public" : "hostels_teaser";
      const { data } = await (supabase as any)
        .from(source)
        .select("*")
        .in("id", list)
        .eq("approval_status", "approved");
      setHostels(data ?? []);
      setLoading(false);
    })();
  }, [ids, favLoading, premiumLoading, isPremium]);

  const availableIds = new Set(hostels.filter(h => !h.is_full).map(h => h.id));
  const unavailableFavIds = Array.from(ids).filter(id => !availableIds.has(id));
  const unavailableHostels = hostels.filter(h => h.is_full);
  const missingCount = unavailableFavIds.length - unavailableHostels.length;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-8">
        <Button asChild variant="ghost" size="sm" className="mb-4">
          <Link to="/student/dashboard"><ArrowLeft className="mr-1 h-4 w-4" />Back to dashboard</Link>
        </Button>

        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-3xl font-extrabold">
              <Heart className="h-7 w-7 fill-destructive text-destructive" /> My Favorites
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {ids.size} {ids.size === 1 ? "hostel" : "hostels"} saved
            </p>
          </div>
        </div>

        {!user ? (
          <Card className="p-12 text-center">
            <p className="mb-3 text-muted-foreground">Sign in to see your saved hostels.</p>
            <Button asChild><Link to="/auth">Sign in</Link></Button>
          </Card>
        ) : loading || favLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : ids.size === 0 ? (
          <Card className="p-12 text-center">
            <Heart className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
            <p className="mb-3 text-muted-foreground">You haven't saved any hostels yet.</p>
            <Button asChild><Link to="/">Browse hostels</Link></Button>
          </Card>
        ) : (
          <>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {hostels.filter(h => !h.is_full).map(h => (
                isPremium
                  ? <HostelCard key={h.id} h={h as any} />
                  : <TeaserCard key={h.id} h={h as any} />
              ))}
            </div>

            {(unavailableHostels.length > 0 || missingCount > 0) && (
              <div className="mt-10">
                <h2 className="mb-3 text-lg font-bold">Unavailable</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {unavailableHostels.map(h => (
                    <Card key={h.id} className="flex gap-3 overflow-hidden p-3 opacity-70">
                      <div className="h-20 w-24 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                        {h.photos?.[0] && <HostelPhoto src={h.photos[0]} alt={h.title} className="h-full w-full grayscale" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="line-clamp-1 font-semibold">{h.title}</p>
                          <button
                            onClick={() => toggle(h.id)}
                            aria-label="Remove"
                            className="text-muted-foreground hover:text-destructive"
                          ><Trash2 className="h-4 w-4" /></button>
                        </div>
                        <p className="text-xs text-muted-foreground">{campusLabel(h.campus)}</p>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-xs font-medium">{formatKES(Number(h.rent))}</span>
                          <Badge variant="destructive" className="text-[10px]">Unavailable</Badge>
                        </div>
                      </div>
                    </Card>
                  ))}
                  {missingCount > 0 && (
                    <Card className="flex items-center justify-between gap-3 p-4 opacity-70">
                      <div>
                        <p className="text-sm font-medium">{missingCount} saved {missingCount === 1 ? "hostel is" : "hostels are"} no longer listed</p>
                        <p className="text-xs text-muted-foreground">They may have been removed or unapproved.</p>
                      </div>
                      <Badge variant="destructive">Unavailable</Badge>
                    </Card>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <Footer />
    </div>
  );
};

export default Favorites;
