/** Only item-scoped menu uploads may be resolved by the public catalog. */
export function menuImagePath(value: string | null): string | null {
  if (!value?.startsWith("storage:")) return null;
  const path = value.slice(8);
  return /^[a-f0-9-]{36}\/[a-f0-9-]{36}\.(png|jpg|webp)$/.test(path) ? path : null;
}
/** Pictures a manager uploaded for an offer live under offers/ in the private menu bucket. */
export function offerImagePath(value: string | null): string | null {
  if (!value?.startsWith("storage:")) return null;
  const path = value.slice(8);
  return /^offers\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(path) ? path : null;
}
