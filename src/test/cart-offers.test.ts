import { describe, expect, it } from "vitest";
import { cartItemOffer, itemOfferDiscount, nextOfferBoundary } from "@/lib/cart-offers";
import { emptyOffer, offerRow, type Offer } from "@/lib/offers";
const now = Date.parse("2026-12-22T12:00:00Z");
const item = { id: "dish", category_id: "category" };
const offer = (patch: Partial<Offer> = {}): Offer => ({ ...offerRow(emptyOffer()), id: "offer", created_at: "2026-12-22T00:00:00Z", scope: "item", item_id: "dish", value: 30, ...patch });
describe("active offers in the cart", () => {
  it("uses the biggest applicable discount on the base dish price", () => {
    const percent = offer();
    expect(cartItemOffer([offer({ value: 10, kind: "fixed" }), percent], item, 50, now)).toBe(percent);
    expect(cartItemOffer([percent], { ...item, id: "other" }, 50, now)).toBeNull();
  });
  it("shows the saved 10 percent couscous discount as 35.10 DH, not the title's percentage", () => {
    const couscous = offer({ value: 10, title_fr: "30% off couscous" });
    expect(39 - itemOfferDiscount(cartItemOffer([couscous], item, 39, now), 39)).toBe(35.1);
  });
  it("uses variant base prices and caps a fixed saving at the base price", () => {
    expect(39 + 8 - itemOfferDiscount(offer(), 39)).toBe(35.3);
    expect(itemOfferDiscount(offer({ kind: "fixed", value: 100 }), 39)).toBe(39);
  });
  it("stops showing an offer exactly when it ends", () => {
    const ending = offer({ ends_at: new Date(now).toISOString() });
    expect(cartItemOffer([ending], item, 50, now - 1)).toBe(ending);
    expect(cartItemOffer([ending], item, 50, now)).toBeNull();
  });
  it("does not show disabled or future offers", () => {
    expect(cartItemOffer([offer({ is_active: false }), offer({ starts_at: new Date(now + 1000).toISOString() })], item, 50, now)).toBeNull();
  });
  it("supports a category discount without applying a whole-cart discount to a dish", () => {
    const category = offer({ scope: "category", item_id: null, category_id: "category" });
    expect(cartItemOffer([offer({ scope: "cart", value: 90 }), category], item, 50, now)).toBe(category);
  });
  it("refreshes at the next start or expiry and ignores past dates", () => {
    expect(nextOfferBoundary([offer({ ends_at: new Date(now + 2000).toISOString() }), offer({ starts_at: new Date(now + 1000).toISOString() })], now)).toBe(now + 1000);
    expect(nextOfferBoundary([offer({ ends_at: new Date(now - 1).toISOString() })], now)).toBeNull();
  });
});
