import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { Dictionary } from "@/i18n/fr";
import { offerImagePath } from "./menu-images";

export type Offer = Database["public"]["Tables"]["offers"]["Row"];
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const text = (max: number) => z.string().trim().max(max);
const date = z.string().refine((v) => v === "" || !Number.isNaN(Date.parse(v)));

/** What a manager may save as an offer; mirrors the database rules so mistakes show before saving. */
export const offerSchema = z.object({
  title_fr: text(80).min(1), title_en: text(80), title_ar: text(80),
  description_fr: text(300), description_en: text(300), description_ar: text(300),
  scope: z.enum(["item", "category", "cart", "delivery"]),
  kind: z.enum(["percent", "fixed"]),
  value: z.number().finite().min(0).max(100000),
  item_id: z.union([uuid, z.literal("")]),
  category_id: z.union([uuid, z.literal("")]),
  min_order: z.number().finite().min(0).max(100000),
  starts_at: date, ends_at: date,
  is_active: z.boolean(),
  image_url: z.string().refine((v) => v === "" || offerImagePath(v) !== null),
}).superRefine((o, ctx) => {
  const issue = (path: string) => ctx.addIssue({ code: "custom", path: [path], message: path });
  if (o.scope === "item" && !o.item_id) issue("item_id");
  if (o.scope === "category" && !o.category_id) issue("category_id");
  if (o.scope !== "delivery" && o.value <= 0) issue("value");
  if (o.scope !== "delivery" && o.kind === "percent" && o.value > 100) issue("value");
  if (o.starts_at && o.ends_at && Date.parse(o.ends_at) <= Date.parse(o.starts_at)) issue("ends_at");
});
export type OfferDraft = z.infer<typeof offerSchema>;

export const emptyOffer = (): OfferDraft => ({ title_fr: "", title_en: "", title_ar: "", description_fr: "", description_en: "", description_ar: "", scope: "cart", kind: "percent", value: 10, item_id: "", category_id: "", min_order: 0, starts_at: "", ends_at: "", is_active: true, image_url: "" });

/** Date and time as a datetime-local field shows it, in the device's own timezone. */
function localInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
export function offerDraft(o: Offer): OfferDraft {
  return { title_fr: o.title_fr, title_en: o.title_en ?? "", title_ar: o.title_ar ?? "", description_fr: o.description_fr ?? "", description_en: o.description_en ?? "", description_ar: o.description_ar ?? "", scope: o.scope, kind: o.kind, value: Number(o.value), item_id: o.item_id ?? "", category_id: o.category_id ?? "", min_order: Number(o.min_order), starts_at: localInput(o.starts_at), ends_at: localInput(o.ends_at), is_active: o.is_active, image_url: o.image_url ?? "" };
}
/** Row to write: only the target matching the offer's type is kept. */
export function offerRow(d: OfferDraft) {
  const free = d.scope === "delivery";
  return {
    title_fr: d.title_fr, title_en: d.title_en || null, title_ar: d.title_ar || null,
    description_fr: d.description_fr || null, description_en: d.description_en || null, description_ar: d.description_ar || null,
    scope: d.scope, kind: free ? ("percent" as const) : d.kind, value: free ? 0 : d.value,
    item_id: d.scope === "item" ? d.item_id : null, category_id: d.scope === "category" ? d.category_id : null,
    min_order: d.min_order, starts_at: d.starts_at ? new Date(d.starts_at).toISOString() : null, ends_at: d.ends_at ? new Date(d.ends_at).toISOString() : null, is_active: d.is_active, image_url: d.image_url || null,
  };
}
/** Short badge such as "-20 %", "-10 DH" or "Livraison offerte". */
export function offerBadge(o: Pick<Offer, "scope" | "kind" | "value">, t: Dictionary): string {
  if (o.scope === "delivery") return t.offer.freeDelivery;
  const value = Number(o.value);
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(2);
  return o.kind === "percent" ? `-${shown} %` : `-${shown} ${t.common.currency}`;
}
export function isRunning(o: Pick<Offer, "is_active" | "starts_at" | "ends_at">, now = Date.now()): boolean {
  return o.is_active && (!o.starts_at || Date.parse(o.starts_at) <= now) && (!o.ends_at || Date.parse(o.ends_at) > now);
}
/** Offers the caller may read: running ones for everyone, all of them for a manager. */
export async function fetchOffers(): Promise<Offer[]> {
  const { data, error } = await supabase.from("offers").select("*").order("created_at", { ascending: false }).order("id").limit(200);
  if (error) throw error;
  return data;
}
/** Free delivery is shown in green, every discount in red. */
export function offerTone(o: Pick<Offer, "scope">): "free" | "discount" {
  return o.scope === "delivery" ? "free" : "discount";
}
export const offerToneClass = { free: "bg-success text-primary-foreground", discount: "bg-primary text-primary-foreground" } as const;
/** The picture shown beside an offer: the manager's own, else the dish's photo for a dish offer, else none. */
export function offerPicture(o: Pick<Offer, "id" | "scope">, uploaded: Record<string, string> | undefined, dishImage: string | null | undefined): string | null {
  return uploaded?.[o.id] ?? (o.scope === "item" && dishImage ? dishImage : null);
}
