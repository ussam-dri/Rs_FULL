import { describe, expect, it } from "vitest";
import { mergeLine } from "@/lib/cart";
import { availableOn, groupSelectionValid, orderErrorText } from "@/lib/menu";
import { fr } from "@/i18n/fr";

describe("Cart rules", () => {
  it("adds the same dish with the same options to the existing line", () => {
    const line = { item_id: "a", variant_id: "v", additive_ids: ["x", "y"], quantity: 1, note: "" };
    const cart = mergeLine(mergeLine([], line), { ...line, additive_ids: ["y", "x"], quantity: 2 });
    expect(cart).toHaveLength(1);
    expect(cart[0]?.quantity).toBe(3);
  });
  it("keeps a different size as a separate line", () => {
    const line = { item_id: "a", variant_id: "v", additive_ids: [], quantity: 1, note: "" };
    expect(mergeLine(mergeLine([], line), { ...line, variant_id: "w" })).toHaveLength(2);
  });
  it("requires exactly one choice in a pick-one group", () => {
    const sauce = { min_select: 1, max_select: 1 };
    expect(groupSelectionValid(sauce, 0)).toBe(false);
    expect(groupSelectionValid(sauce, 1)).toBe(true);
    expect(groupSelectionValid(sauce, 2)).toBe(false);
  });
  it("offers couscous on Friday only", () => {
    const couscous = { available_weekdays: [5], is_available: true };
    expect(availableOn(couscous, 5)).toBe(true);
    expect(availableOn(couscous, 4)).toBe(false);
  });
  it("explains the 3 open orders limit", () => {
    expect(orderErrorText(fr, "TOO_MANY_OPEN_ORDERS")).toBe("Vous avez déjà 3 commandes en cours.");
  });
});
