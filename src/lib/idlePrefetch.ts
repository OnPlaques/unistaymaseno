import { prefetchRoute } from "@/lib/routes";

const slowConnection = () => {
  const c = (navigator as any).connection;
  return !!c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""));
};

/**
 * Makes link taps feel instant:
 *  1. shortly after the first page is idle, quietly download the pages people open most;
 *  2. the moment a finger or mouse touches any internal link, download that page.
 * Skipped on data saver and 2G, where the extra download would cost the student.
 */
export const startRoutePrefetch = () => {
  if (typeof window === "undefined" || slowConnection()) return;

  const onTouch = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!a || a.origin !== window.location.origin) return;
    prefetchRoute(a.pathname);
  };
  document.addEventListener("touchstart", onTouch, { passive: true, capture: true });
  document.addEventListener("pointerover", onTouch, { passive: true, capture: true });
  document.addEventListener("focusin", onTouch, { passive: true, capture: true });

  const idle = (cb: () => void) =>
    (window as any).requestIdleCallback ? (window as any).requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 2500);
  idle(() => {
    ["/houses", "/hostels/x", "/auth"].forEach((p, i) => setTimeout(() => prefetchRoute(p), i * 400));
  });
};
