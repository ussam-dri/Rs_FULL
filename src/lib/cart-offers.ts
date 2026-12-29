import { isRunning, type Offer } from "./offers";

/** Matches the server's best single item/category offer; extras are never discounted. */
export function cartItemOffer(offers: Offer[], item: { id: string; category_id: string }, basePrice: number, now = Date.now()): Offer | null {
  let best: Offer | null = null;
  let saving = 0;
  for (const offer of offers) {
    if (!isRunning(offer, now) || !((offer.scope === "item" && offer.item_id === item.id) || (offer.scope === "category" && offer.category_id === item.category_id))) continue;
    const discount = itemOfferDiscount(offer, basePrice);
    if (discount > saving) { best = offer; saving = discount; }
  }
  return best;
}

/** Wake at starts/ends, rather than leaving an expired price on an open cart. */
export function nextOfferBoundary(offers: Offer[], now: number): number | null {
  const dates = offers.filter((o) => o.is_active).flatMap((o) => [o.starts_at, o.ends_at]).flatMap((date) => date ? [Date.parse(date)] : []).filter((date) => date > now);
  return dates.length ? Math.min(...dates) : null;
}

/** Match the server's cent rounding and never discount extras. */
export function itemOfferDiscount(offer: Offer | null, basePrice: number): number {
  if (!offer) return 0;
  return offer.kind === "percent" ? Math.round(basePrice * Number(offer.value)) / 100 : Math.min(Number(offer.value), basePrice);
}
