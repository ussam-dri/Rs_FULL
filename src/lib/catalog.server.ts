import { createClient } from "@supabase/supabase-js";
import { DEFAULT_MENU_IMAGES } from "./default-menu-images";
import { serverEnv } from "./env.server";
import { menuImagePath, offerImagePath } from "./menu-images";
import type { Database } from "@/integrations/supabase/types";

function publicSupabaseUrl(): string {
  const url =
    serverEnv("SUPABASE_URL") ||
    serverEnv("VITE_SUPABASE_URL") ||
    import.meta.env["VITE_SUPABASE_URL"];
  if (!url) throw new Error("SUPABASE_URL is missing in Worker env.");
  return url;
}

function publicClient() {
  const url = publicSupabaseUrl();
  const key =
    serverEnv("SUPABASE_PUBLISHABLE_KEY") ||
    serverEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
    import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!key) throw new Error("SUPABASE_PUBLISHABLE_KEY is missing in Worker env.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

async function allRows<T>(load: (offset: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const result = await load(rows.length);
    if (result.error) throw result.error;
    if (!result.data?.length) return rows;
    rows.push(...result.data);
  }
}
export async function readMenu() {
  const db = publicClient();
  const [categories, items, variants, groups, additives, itemGroups] = await Promise.all([
    allRows((offset) => db.from("categories").select("id,name_fr,name_ar,name_en,sort_order").eq("is_visible", true).eq("is_archived", false).order("sort_order").order("id").range(offset, offset + 499)),
    allRows((offset) => db.from("items").select("id,category_id,name_fr,name_ar,name_en,description_fr,description_ar,description_en,price,image_url,is_available,is_sample,sort_order,available_weekdays").eq("is_visible", true).eq("is_archived", false).order("sort_order").order("id").range(offset, offset + 499)),
    allRows((offset) => db.from("item_variants").select("id,item_id,name_fr,name_ar,name_en,price,sort_order,is_available").order("sort_order").order("id").range(offset, offset + 499)),
    allRows((offset) => db.from("additive_groups").select("id,name_fr,name_ar,name_en,min_select,max_select,sort_order").eq("is_archived", false).order("sort_order").order("id").range(offset, offset + 499)),
    allRows((offset) => db.from("additives").select("id,group_id,name_fr,name_ar,name_en,price,sort_order,is_available").order("sort_order").order("id").range(offset, offset + 499)),
    allRows((offset) => db.from("item_additive_groups").select("item_id,group_id,sort_order").order("item_id").order("group_id").range(offset, offset + 499)),
  ]);
  // Sign only files referenced by the published rows returned through anonymous RLS.
  const paths = [...new Set(items.flatMap((i) => { const path = menuImagePath(i.image_url); return path ? [path] : []; }))];
  if (paths.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.storage.from("menu-images").createSignedUrls(paths, 3600);
    if (error) throw error;
    const urls = new Map((data ?? []).map((file) => [file.path, file.signedUrl]));
    for (const item of items) {
      const path = menuImagePath(item.image_url);
      if (path) {
        const url = urls.get(path);
        item.image_url = url ? new URL(url).pathname + new URL(url).search : null;
        if (item.image_url) item.image_url = `${publicSupabaseUrl()}${item.image_url}`;
      }
    }
  }
  for (const item of items) {
    if (!item.image_url && DEFAULT_MENU_IMAGES[item.id]) {
      item.image_url = DEFAULT_MENU_IMAGES[item.id];
    }
  }
  return { categories, items, variants, groups, additives, itemGroups };
}
/** Picture links for the offers a visitor may see: only running offers come back through anonymous access. */
export async function readOfferImages(): Promise<Record<string, string>> {
  const { data, error } = await publicClient().from("offers").select("id,image_url").not("image_url", "is", null).order("id").limit(200);
  if (error) throw error;
  const rows = data.flatMap((o) => { const path = offerImagePath(o.image_url); return path ? [{ id: o.id, path }] : []; });
  if (!rows.length) return {};
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const signed = await supabaseAdmin.storage.from("menu-images").createSignedUrls(rows.map((r) => r.path), 3600);
  if (signed.error) throw signed.error;
  const urls = new Map((signed.data ?? []).map((file) => [file.path, file.signedUrl]));
  const out: Record<string, string> = {};
  for (const row of rows) {
    const url = urls.get(row.path);
    if (url) out[row.id] = `${publicSupabaseUrl()}${new URL(url).pathname}${new URL(url).search}`;
  }
  return out;
}
export async function readStoreStatus() {
  const db = publicClient();
  const [settings, open] = await Promise.all([
    db.from("settings").select("restaurant_name,phone,accepting_orders,delivery_fee,min_order").eq("id", 1).single(),
    db.rpc("is_open_now"),
  ]);
  if (settings.error) throw settings.error;
  return { ...settings.data, is_open: open.data === true };
}
