import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { CartLine } from "./menu";

type NewLine = Omit<CartLine, "key">;
type CartValue = {
  lines: CartLine[];
  count: number;
  ready: boolean;
  add: (line: NewLine) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};
const STORAGE_KEY = "dar-cart";
const CartContext = createContext<CartValue | null>(null);

export function lineKey(l: NewLine): string {
  return [l.item_id, l.variant_id ?? "", [...l.additive_ids].sort().join(","), l.note.trim()].join("|");
}
export function mergeLine(lines: CartLine[], line: NewLine): CartLine[] {
  const key = lineKey(line);
  const quantity = Math.max(1, Math.min(50, Math.round(line.quantity)));
  if (lines.some((l) => l.key === key)) return lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + quantity) } : l));
  return [...lines, { ...line, note: line.note.trim(), quantity, key }];
}
function isLine(v: unknown): v is CartLine {
  if (typeof v !== "object" || v === null) return false;
  const l = v as Record<string, unknown>;
  return typeof l["key"] === "string" && typeof l["item_id"] === "string" && (l["variant_id"] === null || typeof l["variant_id"] === "string")
    && Array.isArray(l["additive_ids"]) && l["additive_ids"].every((a) => typeof a === "string") && typeof l["quantity"] === "number" && typeof l["note"] === "string";
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
      if (Array.isArray(saved)) setLines(saved.filter(isLine));
    } catch { /* a damaged saved cart starts empty */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const add = useCallback((line: NewLine) => setLines((prev) => mergeLine(prev, line)), []);
  const setQuantity = useCallback((key: string, quantity: number) => setLines((prev) => (quantity < 1 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, quantity) } : l)))), []);
  const remove = useCallback((key: string) => setLines((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setLines([]), []);
  const value = useMemo<CartValue>(() => ({ lines, count: lines.reduce((n, l) => n + l.quantity, 0), ready, add, setQuantity, remove, clear }), [lines, ready, add, setQuantity, remove, clear]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
