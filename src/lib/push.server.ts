import { buildPushPayload } from "@block65/webcrypto-web-push";
import { p256 } from "@noble/curves/nist.js";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { serverEnv } from "./env.server";
import type { Broadcast } from "./push-schema";

const DEFAULT_SITE = "https://resto.oussama-driouich.link";
const base64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");

function pushAdminClient() {
  const url = serverEnv("SUPABASE_URL") || serverEnv("VITE_SUPABASE_URL");
  const key = serverEnv("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    throw new Error(`Missing Supabase server env: ${[!url && "SUPABASE_URL", !key && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean).join(", ")}`);
  }
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined);
        if (init?.headers) new Headers(init.headers).forEach((value, k) => headers.set(k, value));
        if (key.startsWith("sb_secret_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

/** The site's notification signing keys, derived from one stored secret so both halves always match. */
export async function vapidKeys() {
  const seed = serverEnv("PUSH_VAPID_SEED");
  if (!seed) {
    const cfEnv = (globalThis as { __env__?: Record<string, unknown> }).__env__;
    const keys = cfEnv ? Object.keys(cfEnv).join(",") || "none" : "no __env__";
    throw new Error(`PUSH_VAPID_SEED is not configured (runtime keys: ${keys})`);
  }
  const subject = (serverEnv("PUBLIC_SITE_URL") || DEFAULT_SITE).replace(/\/+$/, "");
  const secret = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`dar-idtnaine-push:${seed}`)));
  return { subject, publicKey: base64Url(p256.getPublicKey(secret, false)), privateKey: base64Url(secret) };
}

export async function saveSubscription(sub: { endpoint: string; p256dh: string; auth: string }) {
  const supabaseAdmin = pushAdminClient();
  const { error } = await supabaseAdmin.from("push_subscriptions").upsert({ ...sub, last_seen_at: new Date().toISOString() }, { onConflict: "endpoint" });
  if (error) throw new Error(`Could not save the subscription: ${error.code ?? ""} ${error.message}`.trim());
}

export async function broadcastOverview() {
  const supabaseAdmin = pushAdminClient();
  const [count, history] = await Promise.all([
    supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("notification_broadcasts").select("id,title,body,url,recipients,sent_count,failed_count,created_at").order("created_at", { ascending: false }).order("id").limit(10),
  ]);
  if (count.error || history.error) throw new Error(`Could not load notifications: ${count.error?.message || history.error?.message}`);
  return { subscribers: count.count ?? 0, history: history.data };
}

/** Sends one notification to every subscribed device, a few at a time, and forgets devices that unsubscribed. */
export async function deliverBroadcast(message: Broadcast, sentBy: string) {
  const supabaseAdmin = pushAdminClient();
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
