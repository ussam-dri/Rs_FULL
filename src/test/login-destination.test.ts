import { describe, expect, it } from "vitest";
import { loginDestination } from "@/lib/login-destination";

describe("role-based login", () => {
  it("sends a manager directly to the dashboard", () => { expect(loginDestination(["client", "admin"])).toBe("/ow/dashboard"); });
  it("sends a driver directly to the delivery panel", () => { expect(loginDestination(["client", "driver"])).toBe("/ow/delvery"); });
  it("sends clients directly to the cart", () => { expect(loginDestination(["client"])).toBe("/cart"); });
  it("sends an account without staff roles to the cart, not a staff panel", () => { expect(loginDestination([])).toBe("/cart"); });
  it("prioritizes the manager panel for an account with both staff roles", () => { expect(loginDestination(["driver", "admin"])).toBe("/ow/dashboard"); });
});
