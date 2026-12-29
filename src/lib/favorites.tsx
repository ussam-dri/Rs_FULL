import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";

const STORAGE_KEY = "dar-favorites";
const MAX_FAVORITES = 200;
type FavoritesValue = { ids: string[]; has: (id: string) => boolean; toggle: (id: string) => Promise<boolean> };
const FavoritesContext = createContext<FavoritesValue | null>(null);

/** Adds the dish when it is missing, removes it when it is already a favorite. */
export function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id].slice(-MAX_FAVORITES);
}
/** Account favorites first, then the ones picked before signing in, without duplicates. */
export function mergeFavorites(saved: string[], local: string[]): string[] {
  return [...new Set([...saved, ...local])];
}
export function readLocalFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter((v): v is string => typeof v === "string"))].slice(-MAX_FAVORITES) : [];
  } catch { return []; }
}
function writeLocalFavorites(ids: string[]) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids)); } catch { /* private browsing: favorites last for this visit only */ }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const userId = user?.id ?? null;
  const [ids, setIds] = useState<string[]>([]);
  const idsRef = useRef(ids);
  idsRef.current = ids;

  useEffect(() => {
    if (loading) return;
    const local = readLocalFavorites();
    if (!userId) { setIds(local); return; }
    let active = true;
    void (async () => {
      // Favorites picked before signing in move to the account; a dish removed from the menu is skipped.
      if (local.length > 0) {
        const { error } = await supabase.from("favorites").upsert(local.map((item_id) => ({ user_id: userId, item_id })), { onConflict: "user_id,item_id", ignoreDuplicates: true });
        if (error) await Promise.all(local.map((item_id) => supabase.from("favorites").upsert({ user_id: userId, item_id }, { onConflict: "user_id,item_id", ignoreDuplicates: true })));
        writeLocalFavorites([]);
      }
      const { data, error } = await supabase.from("favorites").select("item_id").eq("user_id", userId).order("created_at").order("item_id").limit(MAX_FAVORITES);
      if (active) setIds(error ? local : data.map((r) => r.item_id));
    })();
    return () => { active = false; };
  }, [userId, loading]);

  const toggle = useCallback(async (id: string) => {
    const before = idsRef.current;
    const adding = !before.includes(id);
    const next = toggleId(before, id);
    setIds(next);
    if (!userId) { writeLocalFavorites(next); return true; }
    const { error } = adding
      ? await supabase.from("favorites").upsert({ user_id: userId, item_id: id }, { onConflict: "user_id,item_id", ignoreDuplicates: true })
      : await supabase.from("favorites").delete().eq("user_id", userId).eq("item_id", id);
    if (error) { setIds((current) => toggleId(current, id)); return false; }
    return true;
  }, [userId]);

  const value = useMemo<FavoritesValue>(() => ({ ids, has: (id) => ids.includes(id), toggle }), [ids, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}
export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used inside FavoritesProvider");
  return ctx;
}
