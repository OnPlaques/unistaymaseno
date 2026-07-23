import { useState } from "react";
import { X } from "lucide-react";

const ANNOUNCEMENT_TEXT = "Landlords and houses onboarding currently in progress — reopening in 5 days.";

export const AnnouncementBanner = () => {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div
      role="banner"
      className="relative z-50 h-9 w-full overflow-hidden border-b border-black/10 bg-warning text-warning-foreground"
    >
      <style>{`
        @keyframes announcement-marquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .announcement-marquee-track {
          display: flex;
          width: max-content;
          animation: announcement-marquee 30s linear infinite;
          will-change: transform;
        }
        .announcement-marquee-track:hover {
          animation-play-state: paused;
        }
      `}</style>

      <div className="announcement-marquee-track h-full items-center pr-12">
        <span className="whitespace-nowrap px-8 text-xs font-semibold tracking-wide sm:text-sm">
          {ANNOUNCEMENT_TEXT}
        </span>
        <span className="whitespace-nowrap px-8 text-xs font-semibold tracking-wide sm:text-sm">
          {ANNOUNCEMENT_TEXT}
        </span>
        <span className="whitespace-nowrap px-8 text-xs font-semibold tracking-wide sm:text-sm">
          {ANNOUNCEMENT_TEXT}
        </span>
        <span className="whitespace-nowrap px-8 text-xs font-semibold tracking-wide sm:text-sm">
          {ANNOUNCEMENT_TEXT}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Dismiss announcement"
        className="absolute right-0 top-0 flex h-9 w-12 items-center justify-center bg-warning text-warning-foreground transition-colors hover:bg-warning/80 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-warning-foreground/50"
      >
        <X className="h-4 w-4" strokeWidth={2.5} />
      </button>
    </div>
  );
};
