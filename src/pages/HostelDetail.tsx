import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { MapPin, ShieldCheck, ArrowLeft, Check } from "lucide-react";
import { HostelPhoto } from "@/components/HostelPhoto";
import { HostelReviews } from "@/components/HostelReviews";
import { BookingRequestModal } from "@/components/BookingRequestModal";
import { FavoriteButton } from "@/components/FavoriteButton";
import { pushRecentlyViewed, pushContactedLandlord } from "@/lib/localTracking";
import { PremiumBanner } from "@/components/PremiumBanner";
import { usePremium } from "@/hooks/usePremium";
import { PremiumGate } from "@/components/PremiumGate";
import { toast } from "sonner";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

const HostelDetail = () => {
  const { id } = useParams();
  const { user, role } = useAuth();
  const { isPremium } = usePremium();
  const locked = role === "student" && !isPremium;
  const [h, setH] = useState<Hostel | null>(null);
  const [booking, setBooking] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadBooking = useCallback(async () => {
    if (!user || !id) return;
    const { data } = await (supabase as any)
      .from("booking_requests")
      .select("*")
      .eq("hostel_id", id)
      .eq("student_id", user.id)
      .maybeSingle();
    setBooking(data);
  }, [id, user]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase.from("hostels").select("*").eq("id", id).maybeSingle();
        setH(data as Hostel | null);
      } else {
        const { data } = await (supabase as any).from("hostels_public").select("*").eq("id", id).maybeSingle();
        if (data) {
          const { data: wa } = await (supabase as any).rpc("get_hostel_whatsapp", { _hostel_id: id });
          setH({ ...data, whatsapp: wa ?? null } as Hostel);
        } else {
          setH(null);
        }
      }
      setLoading(false);
      loadBooking();
    })();
  }, [id, loadBooking]);

  // Track recently viewed on the device once the hostel loads.
  useEffect(() => {
    if (!h) return;
    pushRecentlyViewed({
      id: h.id,
      title: h.title,
      photo: h.photos?.[0] ?? null,
      campus: h.campus,
      rent: Number(h.rent),
      billing_period: h.billing_period,
    });
  }, [h?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmAgreed = async () => {
    if (!booking) return;
    const { error } = await (supabase as any).rpc("student_confirm_booking", { _booking_id: booking.id });
    if (error) { toast.error(error.message); return; }
    await (supabase as any).rpc("notify_booking_counterparty", {
      _booking_id: booking.id,
      _title: "Student confirmed interest",
      _body: `A student has confirmed interest in your hostel ${h?.title}. Please confirm or decline in your dashboard.`,
      _link: "/landlord/dashboard",
    });
    toast.success("Landlord notified");
    loadBooking();
  };


  if (loading) return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-20 text-center text-muted-foreground">Loading…</div>
    </div>
  );

  if (!h) return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="container py-20 text-center">
        <p className="mb-4 text-muted-foreground">Hostel not found or no longer available.</p>
        <Button asChild variant="outline"><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back to listings</Link></Button>
      </div>
    </div>
  );

  const total = Number(h.rent) + Number(h.deposit ?? 0);

  // Free students see a friendly full-page paywall instead of the details.
  if (locked && user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <PremiumGate />
      </div>
    );
  }


  

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{`${h.title} — UNISTAY`}</title>
        <meta name="description" content={(h.description?.slice(0, 155) || `${h.title} hostel near Maseno University — rent, photos, amenities, and WhatsApp contact on UNISTAY.`)} />
        <link rel="canonical" href={`https://staymaseno.lovable.app/hostels/${h.id}`} />
        <meta property="og:title" content={`${h.title} — UNISTAY`} />
        <meta property="og:description" content={(h.description?.slice(0, 155) || `Verified hostel near Maseno University on UNISTAY.`)} />
        <meta property="og:url" content={`https://staymaseno.lovable.app/hostels/${h.id}`} />
        {h.photos?.[0] && <meta property="og:image" content={h.photos[0]} />}
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Product",
          name: h.title,
          description: h.description ?? undefined,
          image: h.photos ?? undefined,
          offers: { "@type": "Offer", priceCurrency: "KES", price: Number(h.rent), availability: h.status === "booked" ? "https://schema.org/SoldOut" : "https://schema.org/InStock" },
        })}</script>
      </Helmet>
      <Header />
      <main className="container max-w-5xl py-6">
        <Button asChild variant="ghost" size="sm" className="mb-4"><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back</Link></Button>
        <PremiumBanner />


        {(h as any).is_full && (
          <div className="mb-4 rounded-2xl bg-destructive px-4 py-3 text-center text-sm font-bold text-destructive-foreground shadow-card">
            This hostel is currently full — check back later
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-5">
          <div className="md:col-span-3">
            <div className="overflow-hidden rounded-3xl bg-muted shadow-card">
              <div className="aspect-[4/3]">
                {h.photos?.[active] ? (
                  <HostelPhoto src={h.photos[active]} alt={h.title} className="h-full w-full object-cover" />
                ) : <div className="flex h-full items-center justify-center text-muted-foreground">No photo</div>}
              </div>
            </div>
            {h.photos && h.photos.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto">
                {h.photos.map((p, i) => (
                  <button key={i} type="button" aria-label={`View photo ${i + 1} of ${h.photos.length}`} onClick={() => setActive(i)} className={`h-16 w-20 flex-shrink-0 overflow-hidden rounded-lg border-2 ${i === active ? "border-primary" : "border-transparent"}`}>
                    <HostelPhoto src={p} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={
                  h.status === "available" ? "bg-success text-success-foreground" :
                  h.status === "reserved" ? "bg-warning text-warning-foreground" :
                  "bg-destructive text-destructive-foreground"
                }>{h.status}</Badge>
                {h.verified && <Badge className="gap-1 bg-primary"><ShieldCheck className="h-3 w-3" />Verified</Badge>}
              </div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-3xl font-extrabold">{h.title}</h1>
                <FavoriteButton hostelId={h.id} />
              </div>
              {locked ? (
                <LockedField label="Unlock exact location" block>
                  <span className="flex items-center gap-1 text-muted-foreground"><MapPin className="h-4 w-4" />{campusLabel(h.campus)}{h.location_text ? ` · ${h.location_text}` : ""}</span>
                </LockedField>
              ) : (
                <p className="flex items-center gap-1 text-muted-foreground"><MapPin className="h-4 w-4" />{campusLabel(h.campus)}{h.location_text ? ` · ${h.location_text}` : ""}</p>
              )}
              {h.description && (locked ? (
                <LockedField label="Unlock full description" block>
                  <span className="line-clamp-2 text-foreground/80">{h.description}</span>
                </LockedField>
              ) : (
                <p className="leading-relaxed text-foreground/80">{h.description}</p>
              ))}

              {h.amenities?.length > 0 && (
                <div>
                  <h2 className="mb-2 text-xl font-bold">Amenities</h2>
                  <div className="flex flex-wrap gap-2">
                    {h.amenities.map((a) => (
                      <span key={a} className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm">
                        <Check className="h-3 w-3 text-success" />{a}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <Card className="sticky top-20 space-y-4 p-5 shadow-card">
              <div>
                <div className="text-xs uppercase text-muted-foreground">Rent</div>
                {locked ? (
                  <LockedField label="Unlock rent" block>
                    <span className="text-3xl font-extrabold text-primary">{formatKES(Number(h.rent))}</span>
                  </LockedField>
                ) : (
                  <div className="text-3xl font-extrabold text-primary">{formatKES(Number(h.rent))}</div>
                )}
                <div className="text-xs text-muted-foreground">per {h.billing_period}</div>
              </div>

              {h.deposit && Number(h.deposit) > 0 && !locked && (
                <div className="border-t pt-3">
                  <div className="text-xs uppercase text-muted-foreground">Deposit</div>
                  <div className="text-lg font-bold">{formatKES(Number(h.deposit))}</div>
                </div>
              )}

              {!locked && (
                <div className="rounded-2xl bg-gradient-primary p-4 text-primary-foreground shadow-glow">
                  <div className="text-xs uppercase opacity-90">Total move-in cost</div>
                  <div className="text-2xl font-extrabold">{formatKES(total)}</div>
                </div>
              )}

              {locked ? (
                <LockedField label="Unlock landlord contact" block>
                  <span className="w-full text-center">Contact landlord</span>
                </LockedField>
              ) : (h as any).is_full ? (
                <Button disabled className="w-full">Currently Full</Button>
              ) : h.status === "booked" ? (
                <Button disabled className="w-full">Already booked</Button>
              ) : !user || role !== "student" ? (
                <Button asChild className="w-full bg-gradient-primary">
                  <Link to="/auth">Sign in to book</Link>
                </Button>
              ) : booking?.status === "active" ? (
                <Button disabled className="w-full bg-success">Booking confirmed 🎉</Button>
              ) : booking?.status === "declined" ? (
                <Button disabled variant="outline" className="w-full">Request declined</Button>
              ) : booking?.student_confirmed ? (
                <Button disabled className="w-full">Waiting for landlord confirmation…</Button>
              ) : booking ? (
                <Button onClick={confirmAgreed} className="w-full bg-gradient-primary">
                  I have agreed with this landlord
                </Button>
              ) : (
                <Button onClick={() => setModalOpen(true)} className="w-full bg-gradient-primary">
                  Request to Book
                </Button>
              )}
            </Card>
          </div>
        </div>

        <HostelReviews hostelId={h.id} />
      </main>
      {user && (
        <BookingRequestModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          hostelId={h.id}
          hostelTitle={h.title}
          landlordId={h.landlord_id}
          studentId={user.id}
          whatsapp={h.whatsapp ?? null}
          onCreated={loadBooking}
          onContact={() => pushContactedLandlord({ hostelId: h.id, hostelTitle: h.title, landlordId: h.landlord_id })}
        />
      )}
    </div>
  );
};

export default HostelDetail;
