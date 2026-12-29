export type InstallPlatform = "ios" | "android";
const DISMISSED_KEY = "dar-install-dismissed";
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Which phone this is, for the right "add to your phone" steps; null on computers. iPads report as Mac with touch. */
export function installPlatform(userAgent: string, touchPoints: number): InstallPlatform | null {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) return "ios";
  return /Android/.test(userAgent) ? "android" : null;
}
/** True when the site already runs from the phone's home screen. */
export function isInstalled(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);
}
/** A dismissed invitation stays away for a week, then may show again. */
export function wasDismissed(now = Date.now()): boolean {
  try {
    const at = Number(window.localStorage.getItem(DISMISSED_KEY));
    return Number.isFinite(at) && at > 0 && now - at < WEEK;
  } catch { return false; }
}
export function rememberDismissed(now = Date.now()) {
  try { window.localStorage.setItem(DISMISSED_KEY, String(now)); } catch { /* storage blocked */ }
}
