import { useEffect, useRef, useState, type ElementType, type ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  /** Stagger delay in ms, handy for grids. */
  delay?: number;
  as?: ElementType;
  className?: string;
}

// On a slow or data-saving connection (or a reduced-motion setting) show content straight away:
// waiting to fade it in only makes the page look blank while it loads.
const skipAnimation = () => {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return true;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true) return true;
  const c = (navigator as any).connection;
  return !!c && (c.saveData || /(^|-)[23]g$/.test(c.effectiveType ?? ""));
};

/** Fades its content in shortly before it scrolls into view, so fast scrolling never shows a blank gap. */
export const Reveal = ({ children, delay = 0, as: Tag = "div", className = "" }: RevealProps) => {
  const ref = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(skipAnimation);

  useEffect(() => {
    if (shown) return;
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); }
      },
      // Start well before the block reaches the screen (about one screen ahead).
      { threshold: 0, rootMargin: "0px 0px 100% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: shown ? `${delay}ms` : "0ms" }}
      className={`transition-[opacity,transform] duration-500 ease-out ${
        shown ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
      } ${className}`}
    >
      {children}
    </Tag>
  );
};
