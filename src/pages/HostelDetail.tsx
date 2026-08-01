import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { campusLabel, formatKES } from "@/lib/unistay";
import type { Database } from "@/integrations/supabase/types";
import { MapPin, ShieldCheck, ArrowLeft, Check, Phone, Clock, Users, XCircle } from "lucide-react";
import { HostelPhoto } from "@/components/HostelPhoto";
import { HostelReviews } from "@/components/HostelReviews";
import { BookingRequestModal } from "@/components/BookingRequestModal";
import { FavoriteButton } from "@/components/FavoriteButton";
import { WaitingListButton } from "@/components/WaitingListButton";
import { pushRecentlyViewed, pushContactedLandlord } from "@/lib/localTracking";
import { PremiumBanner } from "@/components/PremiumBanner";
import { usePremium } from "@/hooks/usePremium";
import { PremiumGate } from "@/components/PremiumGate";
import {
  requestReservation,
  cancelReservation,
  hasContacted,
  formatCountdown,
} from "@/lib/reservations";
import { toast } from "sonner";

type Hostel = Database["public"]["Tables"]["hostels"]["Row"];

const HostelDetail = () => {
  const { id } = useParams();
  const { user, role } = useAuth();
  const { isPremium, loading: premiumLoading, freePreviewHostelId, refresh: refreshPremium } = usePremium();
  const [previewDenied, setPreviewDenied] = useState(false);
  const isFreePreview = !isPremium && role === "student" && freePreviewHostelId === id;
  const locked = !premiumLoading && role !== "landlord" && role !== "admin" && !isPremium && (previewDenied || !user);
  const [h, setH] = useState<Hostel | null>(null);
  const [booking, setBooking] = useState<any | null>(null);
  const [waitingCount, setWaitingCount] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [contacted, setContacted] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [, forceTick] = useState(0);

  // Re-render every minute so the countdown stays fresh.
  useEffect(() => {
    const t = setInterval(() => forceTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (id) setContacted(hasContacted(id));
  }, [id]);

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

  const claimedForRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    if (premiumLoading) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setPreviewDenied(false);
      const { data: { session } } = await supabase.auth.getSession();
      let canReadFull = !!session && (role === "landlord" || role === "admin" || isPremium);

      // Free student: try to claim (or re-use) the single free preview — once per hostel id.
      if (!canReadFull && session && role === "student") {
        if (claimedForRef.current !== id) {
          claimedForRef.current = id;
          const { data: allowed, error } = await (supabase as any).rpc("claim_free_preview", { _hostel_id: id });
          if (!error && allowed === true) {
            canReadFull = true;
            // Fire and forget — don't await, so we don't retrigger this effect via premiumLoading.
            refreshPremium();
          } else {
            setPreviewDenied(true);
          }
        } else {
          // Already attempted this hostel in this mount; use current known state.
          canReadFull = freePreviewHostelId === id;
          if (!canReadFull) setPreviewDenied(true);
        }
      } else if (!canReadFull) {
        // Signed-out guest — always show the paywall/sign-up prompt.
        setPreviewDenied(true);
      }

      if (cancelled) return;
      if (canReadFull) {
        const { data } = await supabase.from("hostels").select("*").eq("id", id).maybeSingle();
        if (!cancelled) setH(data as Hostel | null);
      } else {
        const { data } = await (supabase as any).from("hostels_teaser").select("*").eq("id", id).maybeSingle();
        if (!cancelled) setH(data ? ({ ...data, whatsapp: null } as any) : null);
      }
      if (cancelled) return;
      setLoading(false);
      loadBooking();
      loadWaitingCount();
    })();
    return () => { cancelled = true; };
  }, [id, role, isPremium, premiumLoading, loadBooking, loadWaitingCount]); // eslint-disable-line react-hooks/exhaustive-deps


  useEffect(() => {
    if (!h) return;
    pushRecentlyViewed({
      id: h.id, title: h.title, photo: h.photos?.[0] ?? null,
      campus: h.campus, rent: Number(h.rent), billing_period: h.billing_period,
    });
  }, [h?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onContacted = () => {
    setContacted(true);
    if (h) pushContactedLandlord({ hostelId: h.id, hostelTitle: h.title, landlordId: h.landlord_id });
  };

  const doRequestReservation = async () => {
    if (!h) return;
    setBusy(true);
    const { error } = await requestReservation(h.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Reservation requested. The landlord has 48 hours to respond.");
    // Refresh hostel to reflect status=reserved, plus booking.
    const { data } = await supabase.from("hostels").select("*").eq("id", h.id).maybeSingle();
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

  if (locked) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <PremiumGate guest={!user} />
      </div>
    );
  }

  const isFull = !!(h as any).is_full || h.status === "booked";
  const isReserved = h.status === "reserved";
  const myBookingIsMine = booking && ["pending", "active"].includes(booking.status);
  const someoneElseReserved = isReserved && !myBookingIsMine;
  const contactOnly = (h as any).booking_mode === "contact_only";

  // Reservation action block for premium students.
  const renderReservationBlock = () => {
    if (isFull) return <Button disabled className="w-full">Not Available</Button>;

    // Listing is contact-only: no in-app booking, just the contact button.
    if (contactOnly) {
      if (!user) {
        return (
          <Button asChild className="w-full bg-gradient-primary">
            <Link to="/auth">Sign in to contact the landlord</Link>
          </Button>
        );
      }
      return (
        <Button className="w-full bg-gradient-primary" onClick={() => setModalOpen(true)}>
          <Phone className="mr-1 h-4 w-4" />Contact Landlord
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

    // Guest or landlord/admin viewing → prompt to sign in as student.
    if (!user || role !== "student") {
      return (
        <Button asChild className="w-full bg-gradient-primary">
          <Link to="/auth">Sign in as a student to reserve</Link>
        </Button>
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
        <Button className="w-full bg-gradient-primary" onClick={() => setModalOpen(true)}>
          <Phone className="mr-1 h-4 w-4" />Contact Landlord
        </Button>
        {contacted && (
          <Button
            className="w-full bg-gradient-primary"
            disabled={busy}
            onClick={doRequestReservation}
          >
            {busy ? "Requesting…" : "Request to Reserve This House"}
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{`${h.title} — UNISTAY`}</title>
        <meta name="description" content={(h.description?.slice(0, 155) || `${h.title} hostel near Maseno University — rent, photos, amenities, and WhatsApp contact on UNISTAY.`)} />
        <link rel="canonical" href={`https://unistaymaseno.com/hostels/${h.id}`} />
        <meta property="og:title" content={`${h.title} — UNISTAY`} />
        <meta property="og:description" content={(h.description?.slice(0, 155) || `Verified hostel near Maseno University on UNISTAY.`)} />
        <meta property="og:url" content={`https://unistaymaseno.com/hostels/${h.id}`} />
        {h.photos?.[0] && <meta property="og:image" content={h.photos[0]} />}
      </Helmet>
      <Header />
      <main className="container max-w-5xl py-6">
        <Button asChild variant="ghost" size="sm" className="mb-4"><Link to="/"><ArrowLeft className="mr-1 h-4 w-4" />Back</Link></Button>
        <PremiumBanner />
        {isFreePreview && (
          <div className="mb-4 rounded-2xl border border-success/40 bg-success/10 px-4 py-3 text-sm font-medium text-success-foreground shadow-card">
            🎁 Your free preview — every other listing needs UniStay+ Premium to view.
          </div>
        )}


        {isFull && (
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

          <div className="md:col-span-2">
            <Card className="sticky top-20 space-y-4 p-5 shadow-card">
              <div>
                <div className="text-xs uppercase text-muted-foreground">Rent</div>
                <div className="text-3xl font-extrabold text-primary">{formatKES(Number(h.rent))}</div>
                <div className="text-xs text-muted-foreground">per {h.billing_period}</div>
              </div>

              {h.deposit && Number(h.deposit) > 0 && (
                <div className="border-t pt-3">
                  <div className="text-xs uppercase text-muted-foreground">Deposit</div>
                  <div className="text-lg font-bold">{formatKES(Number(h.deposit))}</div>
                </div>
              )}

              <div className="rounded-2xl bg-gradient-primary p-4 text-primary-foreground shadow-glow">
                <div className="text-xs uppercase opacity-90">Total move-in cost</div>
                <div className="text-2xl font-extrabold">{formatKES(total)}</div>
              </div>

              {renderReservationBlock()}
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
          whatsapp={h.whatsapp ?? null}
          onContacted={onContacted}
        />
      )}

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
      <Footer />
    </div>
  );
};

export default HostelDetail;
