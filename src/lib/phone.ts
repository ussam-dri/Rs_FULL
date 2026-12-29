/**
 * Normalizes a Moroccan mobile or landline number to +212XXXXXXXXX.
 * Accepts 06..., 07..., 05..., 212..., +212..., 00212..., with spaces, dots or dashes.
 * Returns null when the number is not a valid Moroccan number. Mirrors the database rule.
 */
export function normalizeMoroccanPhone(input: string): string | null {
  let v = input.replace(/[\s\-.()]/g, "");
  if (v.startsWith("00212")) v = `+${v.slice(2)}`;
  if (/^0[5-7]\d{8}$/.test(v)) v = `+212${v.slice(1)}`;
  if (/^212[5-7]\d{8}$/.test(v)) v = `+${v}`;
  return /^\+212[5-7]\d{8}$/.test(v) ? v : null;
}

export function formatMoroccanPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const m = /^\+212(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  if (!m) return e164;
  return `0${m[1]}${m[2]} ${m[3]} ${m[4]} ${m[5]}`;
}
