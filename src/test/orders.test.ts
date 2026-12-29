import { describe, expect, it } from "vitest";
import { isFinishedOrder } from "@/lib/orders";

describe("client order history", () => {
  it("moves a delivered order to history", () => { expect(isFinishedOrder("delivered")).toBe(true); });
  it("also files cancelled and failed orders there", () => {
    expect(isFinishedOrder("cancelled")).toBe(true);
    expect(isFinishedOrder("failed")).toBe(true);
  });
  it("keeps every order still under way with the current ones", () => {
    for (const status of ["new", "accepted", "preparing", "ready", "picked_up", "on_the_way"] as const) expect(isFinishedOrder(status)).toBe(false);
  });
});
