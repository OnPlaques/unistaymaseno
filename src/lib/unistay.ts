export type Campus = "main" | "kisumu" | "yala";

export const CAMPUSES: { value: Campus; label: string; short: string; lat: number; lng: number; radiusKm: number }[] = [
  { value: "main",   label: "Maseno Main Campus",            short: "Main Campus",  lat: -0.0067, lng: 34.5985, radiusKm: 3 },
  { value: "kisumu", label: "Kisumu Campus",                 short: "Kisumu",       lat: -0.0917, lng: 34.7680, radiusKm: 3 },
  { value: "yala",   label: "Odera Okango Campus (Yala)",    short: "Yala",         lat:  0.0991, lng: 34.5376, radiusKm: 3 },
];

export const campusLabel = (c: Campus) =>
  CAMPUSES.find((x) => x.value === c)?.label ?? c;

export const formatKES = (n: number) =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(n);

/**
 * Normalise any locally-entered Kenyan number into the international `254…`
 * form (no leading `+`) that wa.me and tel: links understand. Keeps the shape
 * consistent everywhere we render a call/WhatsApp anchor.
 */
export function formatKenyanPhone(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('254')) return digits;
  if (digits.startsWith('0')) return '254' + digits.slice(1);
  if (digits.startsWith('7') || digits.startsWith('1')) return '254' + digits;
  return digits;
}

/** Pretty-print a Kenyan number as `+254 7XX XXX XXX` for display alongside CTA buttons. */
export function displayKenyanPhone(phone: string | null | undefined): string {
  const d = formatKenyanPhone(phone);
  if (!d) return "";
  const rest = d.slice(3);
  return `+254 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`.trim();
}

export function waLink(phone: string, message?: string): string {
  const digits = formatKenyanPhone(phone);
  if (!digits) return '#';
  const encoded = message ? encodeURIComponent(message) : '';
  return `https://wa.me/${digits}${encoded ? `?text=${encoded}` : ''}`;
}

export const telLink = (phone: string) => `tel:+${formatKenyanPhone(phone)}`;

export const maskPhone = () => "+254 *** *** ***";

// Haversine distance in kilometres between two lat/lng pairs.
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function nearestCampus(lat: number, lng: number) {
  let best = CAMPUSES[0];
  let bestKm = haversineKm(lat, lng, best.lat, best.lng);
  for (const c of CAMPUSES.slice(1)) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestKm) { best = c; bestKm = d; }
  }
  return { campus: best, distanceKm: bestKm };
}

export function isNearAnyCampus(lat: number, lng: number) {
  return CAMPUSES.some(c => haversineKm(lat, lng, c.lat, c.lng) <= c.radiusKm);
}
