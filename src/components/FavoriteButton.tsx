import { Heart } from "lucide-react";
import { useFavorites } from "@/lib/favorites";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

type Props = { hostelId: string; className?: string };

export const FavoriteButton = ({ hostelId, className }: Props) => {
  const { user, role } = useAuth();
  const { ids, toggle } = useFavorites();
  const navigate = useNavigate();
  const saved = ids.has(hostelId);

  // Landlords/admins don't get favourites — hide the heart entirely for them.
  if (user && role && role !== "student") return null;

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { navigate("/auth"); return; }
    toggle(hostelId);
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={saved}
      aria-label={saved ? "Remove from favorites" : "Save to favorites"}
      className={`flex h-9 w-9 items-center justify-center rounded-full bg-background/90 backdrop-blur shadow-card transition hover:scale-110 ${className ?? ""}`}
    >
      <Heart
        className={`h-4 w-4 transition ${saved ? "fill-destructive text-destructive" : "text-foreground"}`}
      />
    </button>
  );
};
