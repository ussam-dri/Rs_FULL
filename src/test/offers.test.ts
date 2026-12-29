import { describe, expect, it } from "vitest";
import { fr } from "@/i18n/fr";
import { emptyOffer, isRunning, offerBadge, offerPicture, offerRow, offerSchema, offerTone } from "@/lib/offers";
import { installPlatform } from "@/lib/install";

const id = "40000000-0000-0000-0000-000000000001";
const draft = () => ({ ...emptyOffer(), title_fr: "Promo" });

describe("offers a manager can save", () => {
  it("accepts a percentage on the whole order", () => { expect(offerSchema.safeParse(draft()).success).toBe(true); });
  it("requires a French title", () => { expect(offerSchema.safeParse({ ...draft(), title_fr: " " }).success).toBe(false); });
  it("rejects more than 100 percent", () => { expect(offerSchema.safeParse({ ...draft(), value: 120 }).success).toBe(false); });
  it("rejects an empty or zero discount", () => {
    expect(offerSchema.safeParse({ ...draft(), value: 0 }).success).toBe(false);
    expect(offerSchema.safeParse({ ...draft(), value: Number.NaN }).success).toBe(false);
  });
  it("requires the dish for a dish offer and the category for a category offer", () => {
    expect(offerSchema.safeParse({ ...draft(), scope: "item" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...draft(), scope: "item", item_id: id }).success).toBe(true);
    expect(offerSchema.safeParse({ ...draft(), scope: "category" }).success).toBe(false);
  });
  it("rejects an end before the start", () => {
    expect(offerSchema.safeParse({ ...draft(), starts_at: "2026-12-24T10:00", ends_at: "2026-12-23T10:00" }).success).toBe(false);
  });
  it("saves free delivery without a discount value or target", () => {
    const parsed = offerSchema.parse({ ...draft(), scope: "delivery", value: 0, item_id: id });
    expect(offerRow(parsed)).toMatchObject({ scope: "delivery", value: 0, item_id: null, category_id: null });
  });
});
describe("offers shown to clients", () => {
  it("labels percentage, fixed and free delivery offers", () => {
    expect(offerBadge({ scope: "cart", kind: "percent", value: 20 }, fr)).toBe("-20 %");
    expect(offerBadge({ scope: "item", kind: "fixed", value: 10 }, fr)).toBe("-10 DH");
    expect(offerBadge({ scope: "delivery", kind: "percent", value: 0 }, fr)).toBe("Livraison offerte");
  });
  it("shows only active offers inside their dates", () => {
    const now = Date.parse("2026-12-22T12:00:00Z");
    expect(isRunning({ is_active: true, starts_at: null, ends_at: null }, now)).toBe(true);
    expect(isRunning({ is_active: false, starts_at: null, ends_at: null }, now)).toBe(false);
    expect(isRunning({ is_active: true, starts_at: "2026-12-23T00:00:00Z", ends_at: null }, now)).toBe(false);
    expect(isRunning({ is_active: true, starts_at: null, ends_at: "2026-12-22T11:00:00Z" }, now)).toBe(false);
  });
});
describe("offer pictures and banners", () => {
  it("shows free delivery in green and discounts in red", () => {
    expect(offerTone({ scope: "delivery" })).toBe("free");
    expect(offerTone({ scope: "cart" })).toBe("discount");
    expect(offerTone({ scope: "item" })).toBe("discount");
  });
  it("keeps the picture optional and accepts only a manager upload", () => {
    expect(offerSchema.safeParse(draft()).success).toBe(true);
    expect(offerSchema.safeParse({ ...draft(), image_url: `storage:offers/${id}.webp` }).success).toBe(true);
    expect(offerSchema.safeParse({ ...draft(), image_url: "https://evil.example/x.png" }).success).toBe(false);
    expect(offerSchema.safeParse({ ...draft(), image_url: `storage:${id}/${id}.webp` }).success).toBe(false);
    expect(offerRow(offerSchema.parse(draft())).image_url).toBeNull();
  });
  it("has no picture, so no banner, unless one was uploaded or the offer is on a dish with a photo", () => {
    expect(offerPicture({ id, scope: "cart" }, {}, "/dish.webp")).toBeNull();
    expect(offerPicture({ id, scope: "delivery" }, undefined, null)).toBeNull();
    expect(offerPicture({ id, scope: "item" }, {}, "/dish.webp")).toBe("/dish.webp");
    expect(offerPicture({ id, scope: "cart" }, { [id]: "/own.webp" }, null)).toBe("/own.webp");
  });
});
describe("phone install invitation", () => {
  it("is offered on iPhone, iPad and Android only", () => {
    expect(installPlatform("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Safari/604.1", 5)).toBe("ios");
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 5)).toBe("ios");
    expect(installPlatform("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile", 5)).toBe("android");
    expect(installPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 0)).toBeNull();
    expect(installPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0", 0)).toBeNull();
  });
});
