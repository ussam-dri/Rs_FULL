import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ItemSheet } from "@/components/ItemSheet";
import { emptyOffer, offerRow, type Offer } from "@/lib/offers";
import { I18nProvider } from "@/i18n";
import type { Menu, MenuItem } from "@/lib/menu";

const { add, close, toast } = vi.hoisted(() => ({ add: vi.fn(), close: vi.fn(), toast: vi.fn() }));
vi.mock("@/lib/cart", () => ({ useCart: () => ({ add }) }));
vi.mock("@/components/Toast", () => ({ useToast: () => toast }));

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) { this.setAttribute("open", ""); },
  });
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const item = {
  id: "dish", name_fr: "Plat", description_fr: "", image_url: null,
  available_weekdays: null, is_available: true, price: 20,
} as unknown as MenuItem;
const menu = {
  items: [item],
  variants: [],
  itemGroups: [{ item_id: item.id, group_id: "sauces", sort_order: 0 }],
  groups: [{ id: "sauces", name_fr: "Sauce", min_select: 1, max_select: 1 }],
  additives: [{ id: "ketchup", group_id: "sauces", name_fr: "Ketchup", price: 0, is_available: true }],
} as unknown as Menu;

describe("Required item options", () => {
  it("shows an error instead of adding until the required choice is selected", () => {
    render(<I18nProvider><ItemSheet menu={menu} item={item} onClose={close} /></I18nProvider>);
    const addButton = screen.getByRole("button", { name: /Ajouter au panier/ });

    expect(addButton).toBeEnabled();
    fireEvent.click(addButton);
    expect(screen.getByRole("alert")).toBeVisible();
    expect(add).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("radio", { name: "Ketchup" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(addButton);
    expect(add).toHaveBeenCalledWith(expect.objectContaining({ additive_ids: ["ketchup"] }));
    expect(close).toHaveBeenCalledOnce();
  });
});

it("shows the active discount on the selected dish and leaves required extras undiscounted", () => {
  const active = { ...offerRow(emptyOffer()), id: "offer", scope: "item", item_id: item.id, value: 30, created_at: "2026-12-22T00:00:00Z" } as Offer;
  const pricedMenu = { ...menu, additives: [{ ...menu.additives[0]!, price: 8 }] };
  render(<I18nProvider><ItemSheet menu={pricedMenu} item={item} offers={[active]} offerNow={Date.now()} onClose={close} /></I18nProvider>);
  expect(screen.getByRole("button", { name: "Ajouter au panier · 14 DH" })).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "Ketchup + 8 DH" }));
  expect(screen.getByRole("button", { name: "Ajouter au panier · 22 DH" })).toBeVisible();
});
