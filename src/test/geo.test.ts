import { describe, expect, it } from "vitest";
import { deliveryAddress } from "@/lib/geo";

describe("delivery address with GPS", () => {
  const here = { lat: 30.38, lng: -9.56 };
  it("keeps a typed address", () => { expect(deliveryAddress(" Rue 12, porte 3 ", here, "GPS")).toBe("Rue 12, porte 3"); });
  it("lets the GPS position stand in for a missing address", () => { expect(deliveryAddress("", here, "Position GPS partagée")).toBe("Position GPS partagée"); });
  it("still needs a typed address without GPS", () => { expect(deliveryAddress("", null, "GPS").length).toBeLessThan(5); });
});
