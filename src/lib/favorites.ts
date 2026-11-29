import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

// A tiny in-module event bus so every mounted component stays in sync
// after a favorite is toggled anywhere in the app.
type Listener = (ids: Set<string>) => void;
const listeners = new Set<Listener>();
let cache: Set<string> | null = null;
let cacheUser: string | null = null;
let cacheAt = 0;
const FRESH_MS = 60_000;
const inflight = new Map<string, Promise<Set<string>>>();

const emit = (ids: Set<string>) => { cache = ids; cacheAt = Date.now(); listeners.forEach(l => l(new Set(ids))); };

const loadIds = async (userId: string) => {
  const { data, error } = await (supabase as any)
    .from("favorites")
    .select("hostel_id")
    .eq("user_id", userId);
  if (error) return new Set<string>();
  return new Set<string>((data ?? []).map((r: any) => r.hostel_id as string));
};

// Every card on a page mounts this hook; they now share one request instead of one each.
const fetchIds = (userId: string) => {
  let p = inflight.get(userId);
  if (!p) {
    p = loadIds(userId).finally(() => inflight.delete(userId));
    inflight.set(userId, p);
  }
  return p;
};

export const useFavorites = () => {
  const { user, role } = useAuth();
  const [ids, setIds] = useState<Set<string>>(() => (cache && cacheUser === user?.id ? cache : new Set()));
  const [loading, setLoading] = useState(() => !(cache && cacheUser === user?.id));

  useEffect(() => {
    if (!user || role !== "student") {
      cache = new Set();
      cacheUser = null;
      setIds(new Set());
      setLoading(false);
      return;
    }
    let cancelled = false;
    const listener: Listener = (next) => setIds(next);
    listeners.add(listener);

    if (cache && cacheUser === user.id) {
      // Show what we already have instantly; refresh quietly only if it has gone stale.
      setIds(cache);
      setLoading(false);
      if (Date.now() - cacheAt < FRESH_MS) return () => { cancelled = true; listeners.delete(listener); };
    } else {
      setLoading(true);
    }
    fetchIds(user.id).then(s => {
      if (cancelled) return;
      cache = s;
      cacheUser = user.id;
      cacheAt = Date.now();
      setIds(s);
      setLoading(false);
    });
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
