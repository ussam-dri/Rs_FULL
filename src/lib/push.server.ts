import { buildPushPayload } from "@block65/webcrypto-web-push";
import { p256 } from "@noble/curves/nist.js";
import { serverEnv } from "./env.server";
import type { Broadcast } from "./push-schema";

const DEFAULT_SITE = "https://rs-full.emulator4acc.workers.dev";
const base64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

/** The site's notification signing keys, derived from one stored secret so both halves always match. */
export async function vapidKeys() {
  const seed = serverEnv("PUSH_VAPID_SEED");
  if (!seed) throw new Error("PUSH_VAPID_SEED is not configured");
  const subject = (serverEnv("PUBLIC_SITE_URL") || DEFAULT_SITE).replace(/\/+$/, "");
  const secret = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`dar-idtnaine-push:${seed}`)));
  return { subject, publicKey: base64Url(p256.getPublicKey(secret, false)), privateKey: base64Url(secret) };
}

export async function saveSubscription(sub: { endpoint: string; p256dh: string; auth: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("push_subscriptions").upsert({ ...sub, last_seen_at: new Date().toISOString() }, { onConflict: "endpoint" });
  if (error) throw new Error("Could not save the subscription");
}

export async function broadcastOverview() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [count, history] = await Promise.all([
    supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("notification_broadcasts").select("id,title,body,url,recipients,sent_count,failed_count,created_at").order("created_at", { ascending: false }).order("id").limit(10),
  ]);
  if (count.error || history.error) throw new Error("Could not load notifications");
  return { subscribers: count.count ?? 0, history: history.data };
}

/** Sends one notification to every subscribed device, a few at a time, and forgets devices that unsubscribed. */
export async function deliverBroadcast(message: Broadcast, sentBy: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const keys = await vapidKeys();
  let recipients = 0; let sent = 0; let failed = 0;
  let lastId = "00000000-0000-0000-0000-000000000000";
  for (;;) {
    const { data, error } = await supabaseAdmin.from("push_subscriptions").select("id,endpoint,p256dh,auth").gt("id", lastId).order("id").limit(300);
    if (error) throw new Error("Could not load subscriptions");
    const last = data.at(-1);
    if (!last) break;
    lastId = last.id;
    recipients += data.length;
    const gone: string[] = [];
    for (let i = 0; i < data.length; i += 6) {
      await Promise.all(data.slice(i, i + 6).map(async (s) => {
        try {
          const payload = await buildPushPayload({ data: message, options: { ttl: 86_400, urgency: "normal" } }, { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } }, keys);
          const res = await fetch(s.endpoint, payload);
          if (res.ok) sent += 1;
          else {
            failed += 1;
            if (res.status === 404 || res.status === 410) gone.push(s.id);
            else console.error(`Push delivery failed [${res.status}]: ${(await res.text()).slice(0, 200)}`);
          }
        } catch (err) {
          failed += 1;
          console.error("Push delivery failed", err instanceof Error ? err.message : err);
        }
      }));
    }
    if (gone.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", gone);
  }
  const { error } = await supabaseAdmin.from("notification_broadcasts").insert({ title: message.title, body: message.body, url: message.url, sent_by: sentBy, recipients, sent_count: sent, failed_count: failed });
  if (error) console.error("Could not record the notification", error.message);
  return { recipients, sent, failed };
}
