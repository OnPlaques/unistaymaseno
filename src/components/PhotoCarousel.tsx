import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HostelPhoto } from "@/components/HostelPhoto";

interface Props {
  photos: string[];
  alt: string;
  /** Controlled index (the detail page keeps its thumbnails in sync with this). */
  index?: number;
  onIndexChange?: (i: number) => void;
  className?: string;
  imgClassName?: string;
  /** Show the "2 / 5" counter (detail page). Cards show dots only. */
  counter?: boolean;
  /** Dim / grey every slide, for fully-booked cards. */
  muted?: boolean;
  loading?: "lazy" | "eager";
  /** Detail page: show the fast copy first, then swap in the original. */
  progressive?: boolean;
}

/** Swipe on phones, arrows on desktop, dots and a counter everywhere. Only nearby photos are loaded. */
export const PhotoCarousel = ({ photos, alt, index, onIndexChange, className = "", imgClassName = "", counter, muted, loading = "lazy", progressive }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const [inner, setInner] = useState(0);
  const current = index ?? inner;
  const raf = useRef(0);
  const total = photos.length;

  const goTo = useCallback((i: number, smooth = true) => {
    const el = ref.current;
    if (!el) return;
    const n = Math.max(0, Math.min(total - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: smooth ? "smooth" : "instant" as ScrollBehavior });
  }, [total]);

  // Keep the scroll position in step with an index changed from outside (thumbnails, keyboard).
  useEffect(() => {
    const el = ref.current;
    if (!el || index == null) return;
    if (Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) !== index) goTo(index);
  }, [index, goTo]);

  const onScroll = () => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      if (i !== current) { setInner(i); onIndexChange?.(i); }
    });
  };

  const stop = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); };
  const step = (d: number) => (e: React.MouseEvent) => { stop(e); goTo(current + d); };

  if (total === 0) {
    return <div className={`flex items-center justify-center bg-muted text-muted-foreground ${className}`}>No photo</div>;
  }

  return (
    <div
      className={`group/pc relative overflow-hidden bg-muted ${className}`}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); goTo(current + 1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
      }}
    >
      <div
        ref={ref}
        onScroll={onScroll}
        tabIndex={total > 1 ? 0 : -1}
        aria-label={total > 1 ? `${alt}, photo ${current + 1} of ${total}. Swipe or use arrow keys.` : alt}
        className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain touch-pan-x touch-pan-y scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ scrollBehavior: "auto" }}
      >
        {photos.map((p, i) => (
          <div key={i} className="h-full w-full shrink-0 snap-center">
            {Math.abs(i - current) <= 1 ? (
              <HostelPhoto src={p} variant={progressive ? "progressive" : "web"} alt={i === 0 ? alt : `${alt}, photo ${i + 1}`} loading={i === 0 ? loading : "lazy"} draggable={false} className={`h-full w-full object-cover ${muted ? "grayscale" : ""} ${imgClassName}`} />
            ) : <div className="h-full w-full bg-muted" />}
          </div>
        ))}
      </div>

      {total > 1 && (
        <>
          <button type="button" aria-label="Previous photo" onClick={step(-1)} disabled={current === 0}
            className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow transition hover:bg-white disabled:opacity-0 md:flex md:opacity-0 md:group-hover/pc:opacity-100 md:group-focus-within/pc:opacity-100 md:disabled:group-hover/pc:opacity-0">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Next photo" onClick={step(1)} disabled={current === total - 1}
            className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow transition hover:bg-white disabled:opacity-0 md:flex md:opacity-0 md:group-hover/pc:opacity-100 md:group-focus-within/pc:opacity-100 md:disabled:group-hover/pc:opacity-0">
            <ChevronRight className="h-5 w-5" />
          </button>
          {counter ? (
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white">{current + 1} / {total}</span>
          ) : (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
              {photos.slice(0, 8).map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === current ? "w-4 bg-white" : "w-1.5 bg-white/60"}`} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
