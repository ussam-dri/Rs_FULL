import type { getPublicMenu } from "./catalog.functions";
import type { Dictionary } from "@/i18n/fr";

export type Menu = Awaited<ReturnType<typeof getPublicMenu>>;
export type MenuItem = Menu["items"][number];
export type CartLine = { key: string; item_id: string; variant_id: string | null; additive_ids: string[]; quantity: number; note: string };

/** Weekday in the restaurant's timezone, 0 = Sunday. */
export function casablancaDow(now = new Date()): number {
  return new Date(now.toLocaleString("en-US", { timeZone: "Africa/Casablanca" })).getDay();
}
export function availableOn(item: Pick<MenuItem, "available_weekdays" | "is_available">, dow: number): boolean {
  return item.is_available && (!item.available_weekdays || item.available_weekdays.includes(dow));
}
export function weekdayName(dow: number, lang: string): string {
  return new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + dow)));
}
/** Displayed estimate of one unit; the server recomputes every price when quoting and ordering. */
export function unitPrice(menu: Menu, line: Pick<CartLine, "item_id" | "variant_id" | "additive_ids">): number | null {
  const item = menu.items.find((i) => i.id === line.item_id);
  if (!item) return null;
  const variant = line.variant_id ? menu.variants.find((v) => v.id === line.variant_id) : undefined;
  const base = Number(variant ? variant.price : item.price);
  const extras = menu.additives.filter((a) => line.additive_ids.includes(a.id)).reduce((sum, a) => sum + Number(a.price), 0);
  return base + extras;
}
/** Says whether the picked extras respect a group's minimum and maximum. */
export function groupSelectionValid(group: { min_select: number; max_select: number }, picked: number): boolean {
  return picked >= group.min_select && picked <= group.max_select;
}
/** Turns a database error such as "ADDITIVE_RULE:<id>" into a translated sentence. */
export function orderErrorText(t: Dictionary, message: string | undefined): string {
  const code = (message ?? "").split(":")[0] ?? "";
  const known = t.orderErrors as Record<string, string>;
  return known[code] ?? t.errors.generic;
}
