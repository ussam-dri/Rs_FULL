// Runs against the public Cloud API: no privileged credentials or test users.
// The amounts below are transcribed from the attached menu, not from the calculation under test.
import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
const env = Object.fromEntries(readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => { const idx = l.indexOf("="); return [l.slice(0, idx), l.slice(idx + 1).replace(/^['"]|['"]$/g, "")]; }));
const url = env["VITE_SUPABASE_URL"];
const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"];
async function api(path: string, data?: unknown) {
  const response = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key ?? "", "Content-Type": "application/json" }, ...(data ? { method: "POST", body: JSON.stringify(data) } : {}) });
  return response.json();
}
describe("Server order pricing", () => {
  it("charges 2 × (39 DH burger + 3 DH cheddar + 8 DH fries), ignoring a forged browser total", async () => {
    const items = await api("items?select=id&name_fr=eq.Smash%20Classic");
    const variants = await api(`item_variants?select=id&item_id=eq.${items[0].id}&name_fr=eq.150%20g`);
    const extras = await api("additives?select=id&or=(and(group_id.eq.40000000-0000-0000-0000-000000000006,name_fr.eq.Sauce%20BBQ),and(group_id.eq.40000000-0000-0000-0000-000000000003,name_fr.in.(Frites,Fromage%20cheddar)))");
    const q = await api("rpc/quote_order", { p_items: [{ item_id: items[0].id, variant_id: variants[0].id, quantity: 2, additive_ids: extras.map((a: { id: string }) => a.id), total: 1 }] });
    expect(q.subtotal).toBe(100);
  });
  it("requires the burger sauce selection", async () => {
    const items = await api("items?select=id&name_fr=eq.Smash%20Classic");
    const variants = await api(`item_variants?select=id&item_id=eq.${items[0].id}&name_fr=eq.150%20g`);
    const q = await api("rpc/quote_order", { p_items: [{ item_id: items[0].id, variant_id: variants[0].id, quantity: 1 }] });
    expect(q.message).toBe("ADDITIVE_RULE:40000000-0000-0000-0000-000000000006");
  });
  it("does not expose orders or promo codes to anonymous visitors", async () => {
    expect(await api("orders")).toEqual([]);
    expect(await api("promo_codes")).toEqual([]);
  });
  it("does not allow anonymous menu edits", async () => {
    const result = await api("rpc/admin_save_menu_item", { p_item_id: "11111111-1111-1111-1111-111111111111", p_item: {}, p_variants: [], p_groups: [] });
    expect(result.code).toBe("42501");
  });
  it("rejects placing an order without signing in", async () => {
    const result = await api("rpc/place_order", { p_items: [], p_customer: {}, p_idempotency_key: "11111111-1111-1111-1111-111111111111" });
    expect(result.code).toBe("42501");
  });
});
