import { Suspense, useCallback, useEffect, useState } from "react";
import { trackHostelView } from "@/lib/trackView";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { hostelQuery } from "@/lib/hostelQueries";
import { Skeleton } from "@/components/ui/skeleton";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { campusLabel, formatKES } from "@/lib/unistay";
import { getHostelPhotoUrl } from "@/components/HostelPhoto";
import type { Database } from "@/integrations/supabase/types";
import { MapPin, ShieldCheck, ArrowLeft, Check, Phone, Clock, Users, XCircle } from "lucide-react";
import { HostelPhoto } from "@/components/HostelPhoto";
import { PhotoCarousel } from "@/components/PhotoCarousel";
import { lazyNamed } from "@/lib/lazy";

const HostelReviews = lazyNamed(() => import("@/components/HostelReviews"), "HostelReviews");
import { BookingRequestModal } from "@/components/BookingRequestModal";
import { FavoriteButton } from "@/components/FavoriteButton";
import { WaitingListButton } from "@/components/WaitingListButton";
import { pushRecentlyViewed, pushContactedLandlord, forgetHostel } from "@/lib/localTracking";
import {
  requestReservation,
  cancelReservation,
  getContactState,
  confirmSpokeWithLandlord,
  type ContactState,
  formatCountdown,
} from "@/lib/reservations";
import { toast } from "sonner";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

const HostelDetail = () => {
  const { id } = useParams();
  const { user, role, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  // Cached per listing: revisiting a hostel (or arriving from a prefetched card) shows it instantly.
  const { data: hostelData, isLoading: loading } = useQuery({ ...hostelQuery(id ?? ""), enabled: !!id });
  const h = (hostelData ?? null) as Hostel | null;
  const setH = (next: Hostel | null) => queryClient.setQueryData(["hostel", id], next);
  const [booking, setBooking] = useState<any | null>(null);
  const [waitingCount, setWaitingCount] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [contactState, setContactState] = useState<ContactState>("none");
  const [active, setActive] = useState(0);
  const [roomTypes, setRoomTypes] = useState<any[]>([]);
  const [rtId, setRtId] = useState<string | null>(null);
  const [myGender, setMyGender] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [, forceTick] = useState(0);

  // Re-render every minute so the countdown stays fresh.
  useEffect(() => {
    const t = setInterval(() => forceTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => { if (id) trackHostelView(id); }, [id]);

  useEffect(() => {
    if (id && user) getContactState(id, user.id).then(setContactState);
  }, [id, user]);

  const isHostelKind = (h as any)?.listing_kind === "hostel";
  useEffect(() => {
    if (!id || !isHostelKind) return;
    (supabase as any).rpc("get_hostel_room_types", { _hostel_id: id }).then(({ data }: any) => setRoomTypes(data ?? []));
  }, [id, isHostelKind, booking?.status]);
  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("gender").eq("id", user.id).maybeSingle().then(({ data }) => setMyGender((data as any)?.gender ?? null));
  }, [user]);

  const loadBooking = useCallback(async () => {
    if (!user || !id) return;
    const { data } = await (supabase as any)
      .from("booking_requests")
      .select("*")
      .eq("hostel_id", id)
      .eq("student_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setBooking(data);
  }, [id, user]);

  const loadWaitingCount = useCallback(async () => {
    if (!id) return;
    const { count } = await (supabase as any)
      .from("waiting_list")
      .select("id", { count: "exact", head: true })
      .eq("hostel_id", id);
    setWaitingCount(count ?? 0);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    loadBooking();
    loadWaitingCount();
  }, [id, loadBooking, loadWaitingCount]);

  useEffect(() => {
    if (!h) return;
    pushRecentlyViewed({
      id: h.id, title: h.title, photo: h.photos?.[0] ?? null,
      campus: h.campus, rent: Number(h.rent), billing_period: h.billing_period,
    });
  }, [h?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!loading && !h && id) forgetHostel(id);
  }, [loading, h, id]);

  const onContacted = () => {
    setContactState((c) => (c === "spoke" ? c : "contacted"));
    if (h) pushContactedLandlord({ hostelId: h.id, hostelTitle: h.title, landlordId: h.landlord_id });
  };
  const confirmSpoke = async () => {
    if (!h) return;
    setBusy(true);
    const { error } = await confirmSpokeWithLandlord(h.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setContactState("spoke");
    toast.success("Thanks. You can now request to reserve this house.");
  };


  const doRequestReservation = async () => {
    if (!h) return;
    setBusy(true);
    if (isHostelKind && !rtId) { setBusy(false); toast.error("Choose a room type first"); return; }
    const { error } = await requestReservation(h.id, isHostelKind ? rtId : null);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Reservation requested. The landlord has 48 hours to respond.");
    // Refresh hostel to reflect status=reserved, plus booking.
    const { data } = await (supabase as any).from("hostels_public").select("*").eq("id", h.id).maybeSingle();
    setH(data as Hostel | null);
    loadBooking();
  };

  const doCancelReservation = async () => {
    if (!booking) return;
    setBusy(true);
    const { error } = await cancelReservation(booking.id, cancelReason);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Reservation cancelled");
    setCancelOpen(false);
    setCancelReason("");
    const { data } = await supabase.from("hostels").select("*").eq("id", h!.id).maybeSingle();
    setH(data as Hostel | null);
    loadBooking();
  };

  if (loading) return (
    <div className="container grid gap-8 py-8 lg:grid-cols-[2fr_1fr]" aria-busy="true" aria-label="Loading">
      <div className="space-y-4">
        <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-32 w-full" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );

  if (!h) return (
    <div className="min-h-screen bg-background">
      <div className="container py-20 text-center">
        <p className="mb-4 text-muted-foreground">Hostel not found or no longer available.</p>
        <Button asChild variant="outline"><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back to listings</Link></Button>
      </div>
    </div>
  );

  const total = Number(h.rent) + Number(h.deposit ?? 0);

  const isFull = !!(h as any).is_full || h.status === "booked";
  const isReserved = h.status === "reserved" && !isHostelKind;
  const myBookingIsMine = booking && ["pending", "active"].includes(booking.status);
  const someoneElseReserved = isReserved && !myBookingIsMine;
  const contactOnly = (h as any).booking_mode === "contact_only";

  // Reservation and landlord-contact actions require an authenticated student account.
  const renderReservationBlock = () => {
    if (isFull) return <Button disabled className="w-full">Not Available</Button>;

    // Listing is contact-only: no in-app booking, just the contact button.
    if (contactOnly) {
      return (
        <Button size="sm" className="w-full bg-gradient-primary [@media(pointer:coarse)]:min-h-9" onClick={() => setModalOpen(true)}>
          <Phone className="mr-1 h-3.5 w-3.5" />Contact Landlord
        </Button>
      );
    }



    // Someone else has the pending / active reservation on this hostel.
    if (someoneElseReserved) {
      return (
        <div className="space-y-2">
          <p className="rounded-md bg-warning/10 px-3 py-2 text-xs text-warning-foreground">
            This house has a pending reservation. Join the waiting list to be notified if it becomes available.
          </p>
          <WaitingListButton hostelId={h.id} className="w-full" size="default" />
        </div>
      );
    }

    // Still working out who is signed in: hold the space instead of flashing the guest buttons first.
    if (authLoading) return <div className="h-9 w-full animate-pulse rounded-md bg-muted" aria-busy="true" />;

    // Guest or landlord/admin viewing: they can still reach the landlord; only reserving needs a student account.
    if (!user || role !== "student") {
      return (
        <div className="space-y-2">
          <Button size="sm" className="w-full bg-gradient-primary [@media(pointer:coarse)]:min-h-9" onClick={() => setModalOpen(true)}>
            <Phone className="mr-1 h-3.5 w-3.5" />Contact Landlord
          </Button>
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link to="/auth">Sign in as a student to reserve</Link>
          </Button>
        </div>
      );
    }

    if (booking?.status === "pending") {
      const expires = formatCountdown(booking.reservation_expires_at);
      return (
        <div className="space-y-2">
          <Button disabled className="w-full">Reservation Pending — Waiting for Landlord</Button>
          {expires && <p className="text-center text-xs text-muted-foreground"><Clock className="mr-1 inline h-3 w-3" />{expires}</p>}
          <Button variant="outline" className="w-full text-destructive" onClick={() => setCancelOpen(true)}>
            <XCircle className="mr-1 h-4 w-4" />Cancel Reservation
          </Button>
        </div>
      );
    }

    if (booking?.status === "active") {
      return (
        <div className="space-y-2">
          <Button disabled className="w-full bg-success">Reservation Confirmed 🎉</Button>
          <p className="text-center text-xs text-muted-foreground">
            The landlord will mark you as moved in once you arrive.
            {booking.reservation_expires_at && <> The house is held for you until {new Date(booking.reservation_expires_at).toLocaleDateString()}.</>}
          </p>
          <Button variant="outline" className="w-full text-destructive" onClick={() => setCancelOpen(true)}>
            <XCircle className="mr-1 h-4 w-4" />Cancel Reservation
          </Button>
        </div>
      );
    }

    // No active/pending booking of mine — show contact then reserve flow.
    return (
      <div className="space-y-2">
        <Button size="sm" className="w-full bg-gradient-primary [@media(pointer:coarse)]:min-h-9" onClick={() => setModalOpen(true)}>
          <Phone className="mr-1 h-3.5 w-3.5" />Contact Landlord
        </Button>
        {contactState === "contacted" && (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs text-amber-900">Reserving unlocks after you have spoken with the landlord. Have you?</p>
            <Button size="sm" variant="outline" className="w-full border-amber-300 bg-white [@media(pointer:coarse)]:min-h-9" disabled={busy} onClick={confirmSpoke}>
              Yes, we have spoken
            </Button>
          </div>
        )}
        {contactState === "spoke" && (
          <Button
            className="w-full bg-gradient-primary"
            disabled={busy || (isHostelKind && !rtId)}
            onClick={doRequestReservation}
          >
            {busy ? "Requesting…" : isHostelKind ? (rtId ? "Reserve a place in this room type" : "Choose a room type above") : "Request to Reserve This House"}
          </Button>
        )}
      </div>
    );
  };

  const seoDescription = (() => {
    const per = h.billing_period === "semester" ? "per semester" : "per month";
    const lead = `${h.title} near ${campusLabel(h.campus)}: ${formatKES(Number(h.rent))} ${per}`;
    const extra = (h.description || "").replace(/\s+/g, " ").trim();
    const text = extra ? `${lead}. ${extra}` : `${lead}. Photos, amenities and landlord contact on UniStay, the student housing platform for Maseno University.`;
    return text.length > 158 ? `${text.slice(0, 155).trimEnd()}...` : text;
  })();
  const seoImage = getHostelPhotoUrl(h.photos?.[0]) ?? "https://unistaymaseno.com/og-image.png";
  const seoJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Accommodation",
        "@id": `https://unistaymaseno.com/hostels/${h.id}#accommodation`,
        name: h.title,
        description: seoDescription,
        url: `https://unistaymaseno.com/hostels/${h.id}`,
        image: seoImage,
        address: { "@type": "PostalAddress", addressLocality: h.location_text || campusLabel(h.campus), addressRegion: "Kisumu County", addressCountry: "KE" },
        ...(h.latitude != null && h.longitude != null ? { geo: { "@type": "GeoCoordinates", latitude: h.latitude, longitude: h.longitude } } : {}),
        amenityFeature: (h.amenities ?? []).map((a: string) => ({ "@type": "LocationFeatureSpecification", name: a, value: true })),
        offers: { "@type": "Offer", price: Number(h.rent), priceCurrency: "KES", availability: isFull ? "https://schema.org/SoldOut" : "https://schema.org/InStock", url: `https://unistaymaseno.com/hostels/${h.id}` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://unistaymaseno.com/" },
          { "@type": "ListItem", position: 2, name: "Student housing", item: "https://unistaymaseno.com/#accommodation" },
          { "@type": "ListItem", position: 3, name: h.title, item: `https://unistaymaseno.com/hostels/${h.id}` },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{`${h.title} | ${campusLabel(h.campus)} student housing | UniStay`}</title>
        <meta name="description" content={seoDescription} />
        <link rel="canonical" href={`https://unistaymaseno.com/hostels/${h.id}`} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="UniStay" />
        <meta property="og:title" content={`${h.title} | ${campusLabel(h.campus)} | UniStay`} />
        <meta property="og:description" content={seoDescription} />
        <meta property="og:url" content={`https://unistaymaseno.com/hostels/${h.id}`} />
        <meta property="og:image" content={seoImage} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${h.title} | UniStay`} />
        <meta name="twitter:description" content={seoDescription} />
        <meta name="twitter:image" content={seoImage} />
        <script type="application/ld+json">{JSON.stringify(seoJsonLd)}</script>
      </Helmet>
      <main className="container max-w-5xl py-6">
        <Button asChild variant="ghost" size="sm" className="mb-4"><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back</Link></Button>
        {isFull && (
          <div className="mb-4 rounded-2xl bg-destructive px-4 py-3 text-center text-sm font-bold text-destructive-foreground shadow-card">
            This hostel is currently full — check back later
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-5">
          <div className="min-w-0 md:col-span-3">
            <div className="overflow-hidden rounded-3xl bg-muted shadow-card">
              <PhotoCarousel photos={h.photos ?? []} alt={h.title} index={active} onIndexChange={setActive} counter progressive loading="eager" className="aspect-[4/3] w-full" />
            </div>
            {h.photos && h.photos.length > 1 && (
              <div className="mt-3 flex max-w-full gap-2 overflow-x-auto overscroll-x-contain">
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
                  isFull ? "bg-destructive text-destructive-foreground" :
                  h.status === "reserved" ? "bg-warning text-warning-foreground" :
                  "bg-success text-success-foreground"
                }>
                  {isFull ? "Fully Booked" : h.status === "reserved" ? "Reserved" : "Available"}
                </Badge>
                {h.verified && <Badge className="gap-1 bg-primary"><ShieldCheck className="h-3 w-3" />Verified</Badge>}
              </div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-3xl font-extrabold">{h.title}</h1>
                <FavoriteButton hostelId={h.id} />
              </div>
              <p className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-4 w-4" />{campusLabel(h.campus)}{h.location_text ? ` · ${h.location_text}` : ""}
              </p>
              {h.description && <p className="leading-relaxed text-foreground/80">{h.description}</p>}
              {(h as any).rules && (
                <div className="rounded-xl border p-4">
                  <h3 className="mb-1 text-sm font-bold">House rules</h3>
                  <p className="whitespace-pre-line text-sm text-foreground/80">{(h as any).rules}</p>
                </div>
              )}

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

              {waitingCount > 0 && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Users className="h-3.5 w-3.5" />
                  {waitingCount} student{waitingCount === 1 ? "" : "s"} are waiting for this house
                </p>
              )}
            </div>
          </div>

          <div className="min-w-0 md:col-span-2">
            <Card className="sticky top-20 space-y-4 p-5 shadow-card">
              {isHostelKind ? (
                <div className="space-y-2">
                  <div className="text-xs uppercase text-muted-foreground">Choose a room type · price per person / {h.billing_period}</div>
                  {roomTypes.length === 0 && <p className="text-sm text-muted-foreground">No room types listed yet.</p>}
                  {roomTypes.map((r: any) => {
                    const full = r.spots_left <= 0;
                    const wrongGender = r.gender !== "any" && !!myGender && myGender !== r.gender;
                    const disabled = full || wrongGender;
                    const on = rtId === r.id;
                    return (
                      <button key={r.id} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => setRtId(r.id)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 p-3 text-left transition-colors ${on ? "border-primary bg-secondary" : "border-border"} ${disabled ? "opacity-50" : "hover:border-primary/60"}`}>
                        <span>
                          <span className="block text-sm font-bold">{r.people_per_room === 1 ? "Single room" : `${r.people_per_room} people per room`}</span>
                          <span className="block text-xs text-muted-foreground">
                            {r.gender === "female" ? "Girls only" : r.gender === "male" ? "Boys only" : "Girls and boys"} · {full ? "Full" : `${r.spots_left} place${r.spots_left === 1 ? "" : "s"} left`}
                            {wrongGender ? " · not for your profile" : ""}
                          </span>
                          {r.deposit != null && Number(r.deposit) > 0 && <span className="block text-xs text-muted-foreground">Deposit {formatKES(Number(r.deposit))}</span>}
                        </span>
                        <span className="text-base font-extrabold text-primary">{formatKES(Number(r.price_per_person))}</span>
                      </button>
                    );
                  })}
                  {(h as any).distance_from_campus_m ? <p className="text-xs text-muted-foreground">{(h as any).distance_from_campus_m >= 1000 ? `${((h as any).distance_from_campus_m / 1000).toFixed(1)} km` : `${(h as any).distance_from_campus_m} m`} from campus</p> : null}
                </div>
              ) : (
              <div>
                <div className="text-xs uppercase text-muted-foreground">Rent</div>
                <div className="text-3xl font-extrabold text-primary">{formatKES(Number(h.rent))}</div>
                <div className="text-xs text-muted-foreground">per {h.billing_period}</div>
              </div>
              )}

              {!isHostelKind && h.deposit && Number(h.deposit) > 0 && (
                <div className="border-t pt-3">
                  <div className="text-xs uppercase text-muted-foreground">Deposit</div>
                  <div className="text-lg font-bold">{formatKES(Number(h.deposit))}</div>
                </div>
              )}

              {!isHostelKind && (
              <div className="rounded-2xl bg-gradient-primary p-4 text-primary-foreground shadow-glow">
                <div className="text-xs uppercase opacity-90">Total move-in cost</div>
                <div className="text-2xl font-extrabold">{formatKES(total)}</div>
              </div>
              )}

              {renderReservationBlock()}
            </Card>
          </div>
        </div>

        <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}><HostelReviews hostelId={h.id} /></Suspense>
      </main>

      <BookingRequestModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        hostelId={h.id}
        hostelTitle={h.title}
        whatsapp={user ? (h.whatsapp ?? null) : null}
        isHostel={isHostelKind}
        signedIn={!!user}
        canReserve={role === "student"}
        onContacted={onContacted}
      />

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Cancel reservation</DialogTitle>
            <DialogDescription>
              Please share a short reason so we can improve the experience.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Found a different house, changed universities…"
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Keep reservation</Button>
            <Button variant="destructive" disabled={busy || !cancelReason.trim()} onClick={doCancelReservation}>
              {busy ? "Cancelling…" : "Cancel reservation"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default HostelDetail;
