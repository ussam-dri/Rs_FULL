/** Formats a MAD amount as "45 DH" (or "45,50 DH" when there are cents). */
export function formatDH(value: number | string | null | undefined, unit = "DH"): string {
  const n = typeof value === "string" ? Number(value) : (value ?? 0);
  if (!Number.isFinite(n)) return `0 ${unit}`;
  const rounded = Math.round(n * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2).replace(".", ",");
  return `${text} ${unit}`;
}
