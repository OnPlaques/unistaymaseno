export type Campus = "main" | "kisumu" | "yala";

export const CAMPUSES: { value: Campus; label: string; short: string }[] = [
  { value: "main", label: "Maseno Main Campus", short: "Main Campus" },
  { value: "kisumu", label: "Kisumu Town Campus", short: "Kisumu Town" },
  { value: "yala", label: "Odera Akang'o Campus (Yala)", short: "Yala" },
];

export const campusLabel = (c: Campus) =>
  CAMPUSES.find((x) => x.value === c)?.label ?? c;

export const formatKES = (n: number) =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", maximumFractionDigits: 0 }).format(n);

export const waLink = (phone: string, message: string) => {
  const clean = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
};
