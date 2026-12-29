import { describe, expect, it } from "vitest";
import { mergeFavorites, toggleId } from "@/lib/favorites";

describe("favorites", () => {
  it("adds a dish that is not a favorite yet", () => { expect(toggleId(["a"], "b")).toEqual(["a", "b"]); });
  it("removes a dish that is already a favorite", () => { expect(toggleId(["a", "b"], "a")).toEqual(["b"]); });
  it("keeps account favorites and adds the ones picked before signing in, once each", () => {
    expect(mergeFavorites(["a", "b"], ["b", "c"])).toEqual(["a", "b", "c"]);
  });
});
