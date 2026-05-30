export type Campus = "main" | "kisumu" | "yala";

export const CAMPUSES: { value: Campus; label: string; short: string; lat: number; lng: number; radiusKm: number }[] = [
  { value: "main",   label: "Maseno Main Campus",            short: "Main Campus",  lat:  0.0051, lng: 34.5984, radiusKm: 3 },
  { value: "kisumu", label: "Kisumu Campus",                 short: "Kisumu",       lat: -0.1022, lng: 34.7617, radiusKm: 3 },
  { value: "yala",   label: "Odera Okango Campus (Yala)",    short: "Yala",         lat: -0.3167, lng: 34.5667, radiusKm: 3 },
];

export const campusLabel = (c: Campus) =>
  CAMPUSES.find((x) => x.value === c)?.label ?? c;

export const formatKES = (n: number) =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(n);

export const waLink = (phone: string, message: string) => {
  const clean = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
};

export const telLink = (phone: string) => `tel:+${phone.replace(/[^\d]/g, "")}`;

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
