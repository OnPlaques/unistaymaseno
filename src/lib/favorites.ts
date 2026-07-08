import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// A tiny in-module event bus so every mounted component stays in sync
// after a favorite is toggled anywhere in the app.
type Listener = (ids: Set<string>) => void;
const listeners = new Set<Listener>();
let cache: Set<string> | null = null;

const emit = (ids: Set<string>) => { cache = ids; listeners.forEach(l => l(new Set(ids))); };

const loadIds = async (userId: string) => {
  const { data, error } = await (supabase as any)
    .from("favorites")
    .select("hostel_id")
    .eq("user_id", userId);
  if (error) return new Set<string>();
  return new Set<string>((data ?? []).map((r: any) => r.hostel_id as string));
};

export const useFavorites = () => {
  const { user, role } = useAuth();
  const [ids, setIds] = useState<Set<string>>(cache ?? new Set());
  const [loading, setLoading] = useState(!cache);

  useEffect(() => {
    if (!user || role !== "student") {
      cache = new Set();
      setIds(new Set());
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    loadIds(user.id).then(s => {
      if (cancelled) return;
      cache = s;
      setIds(s);
      setLoading(false);
    });
    const listener: Listener = (next) => setIds(next);
    listeners.add(listener);
    return () => { cancelled = true; listeners.delete(listener); };
  }, [user?.id, role]);

  const toggle = useCallback(async (hostelId: string) => {
    if (!user) { toast.error("Sign in to save hostels"); return; }
    if (role !== "student") { toast.error("Only students can save hostels"); return; }
    const next = new Set(cache ?? ids);
    if (next.has(hostelId)) {
      next.delete(hostelId);
      emit(next);
      const { error } = await (supabase as any).from("favorites").delete()
        .eq("user_id", user.id).eq("hostel_id", hostelId);
      if (error) { toast.error("Could not remove favorite"); const r = await loadIds(user.id); emit(r); }
      else toast.success("Removed from favorites");
    } else {
      next.add(hostelId);
      emit(next);
      const { error } = await (supabase as any).from("favorites")
        .insert({ user_id: user.id, hostel_id: hostelId });
      if (error && !/duplicate/i.test(error.message)) {
        toast.error("Could not save"); const r = await loadIds(user.id); emit(r);
      } else {
        toast.success("Saved to favorites");
      }
    }
  }, [user, role, ids]);

  return { ids, loading, toggle, count: ids.size };
};
