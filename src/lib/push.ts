export type PushStatus = "unsupported" | "framed" | "default" | "granted" | "denied";
export type PushResult = "registered" | "denied" | "framed" | "unsupported" | "failed";

/** Where this browser stands; "framed" is the editor preview, where browsers never show the permission question. */
export function pushStatus(): PushStatus {
  if (typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "granted") return "granted";
  let framed = true;
  try { framed = window.top !== window.self; } catch { /* a cross-origin parent means framed */ }
  return framed ? "framed" : "default";
}
export function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(base64Url.length / 4) * 4, "=");
  const raw = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}
const encode = (buffer: ArrayBuffer | null) => (buffer ? btoa(String.fromCharCode(...new Uint8Array(buffer))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "") : "");

/** Asks for permission when needed (call from a click), subscribes this device and saves the subscription. */
export async function enablePush(getKey: () => Promise<{ key: string }>, save: (sub: { endpoint: string; p256dh: string; auth: string }) => Promise<unknown>): Promise<PushResult> {
  const status = pushStatus();
  if (status === "unsupported" || status === "framed" || status === "denied") return status;
  try {
    const permission = status === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") return "denied";
    const registration = await navigator.serviceWorker.register("/push-sw.js", { scope: "/", updateViaCache: "none" });
    await navigator.serviceWorker.ready;
    const { key } = await getKey();
    let subscription = await registration.pushManager.getSubscription();
    const current = subscription?.options.applicationServerKey;
    if (subscription && current && encode(current) !== key) { await subscription.unsubscribe(); subscription = null; }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
    await save({ endpoint: subscription.endpoint, p256dh: encode(subscription.getKey("p256dh")), auth: encode(subscription.getKey("auth")) });
    return "registered";
  } catch (err) {
    console.error("Could not turn notifications on", err);
    return "failed";
  }
}
