import { z } from "zod";

// Only the browsers' own notification services: the server never calls an address a visitor made up.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function isPushEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.username === "" && url.password === "" && (url.port === "" || url.port === "443") && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch { return false; }
}
const key = z.string().regex(/^[A-Za-z0-9_-]+={0,2}$/);
export const subscriptionSchema = z.object({
  endpoint: z.string().max(2000).refine(isPushEndpoint),
  p256dh: key.min(80).max(120),
  auth: key.min(16).max(40),
});
export const BROADCAST_LINKS = ["/", "/offers"] as const;
export const broadcastSchema = z.object({
  title: z.string().trim().min(1).max(60),
  body: z.string().trim().min(1).max(180),
  url: z.enum(BROADCAST_LINKS),
});
export type Broadcast = z.infer<typeof broadcastSchema>;
