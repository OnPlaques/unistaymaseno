import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Because the header and footer stay mounted between pages, the browser keeps the old scroll position.
 * This sends every new page to its top, or to the section named in the link (for example /#accommodation).
 */
export const ScrollManager = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    const jump = () => {
      const el = id ? document.getElementById(id) : null;
      if (el) {
        const header = document.querySelector("header");
        const offset = header ? header.getBoundingClientRect().height : 0;
        window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset - 8), left: 0, behavior: "instant" as ScrollBehavior });
        return true;
      }
      return false;
    };
    if (!id) { window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior }); return; }
    if (jump()) return;
    if (pathname !== "/") { window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior }); return; }
    // The section may still be loading (lazy page). Try for a moment, then fall back to the top.
    let tries = 0;
    const t = window.setInterval(() => {
      tries++;
      if (jump() || tries > 20) {
        window.clearInterval(t);
        if (tries > 20) window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      }
    }, 100);
    return () => window.clearInterval(t);
  }, [pathname, hash]);

  return null;
};
