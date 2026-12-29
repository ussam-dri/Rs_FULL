// @vitest-environment node
import { buildPushPayload } from "@block65/webcrypto-web-push";
import { p256 } from "@noble/curves/nist.js";
import { describe, expect, it } from "vitest";
import { broadcastSchema, isPushEndpoint, subscriptionSchema } from "@/lib/push-schema";
import { vapidKeys } from "@/lib/push.server";

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

describe("notification subscriptions", () => {
  it("accepts only the browsers' notification services", () => {
    expect(isPushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushEndpoint("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(isPushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isPushEndpoint("https://evil.example/fcm.googleapis.com")).toBe(false);
    expect(isPushEndpoint("https://fcm.googleapis.com.evil.example/x")).toBe(false);
    expect(isPushEndpoint("https://localhost/x")).toBe(false);
  });
  it("rejects a subscription with malformed keys", () => {
    expect(subscriptionSchema.safeParse({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", p256dh: "x", auth: "y" }).success).toBe(false);
  });
});
describe("manager notifications", () => {
  it("needs a title and a message and only links inside the site", () => {
    expect(broadcastSchema.safeParse({ title: "Promo", body: "Ce soir", url: "/offers" }).success).toBe(true);
    expect(broadcastSchema.safeParse({ title: " ", body: "Ce soir", url: "/" }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: "Promo", body: "Ce soir", url: "https://evil.example" }).success).toBe(false);
  });
  it("signs and encrypts a message for a device with stable keys", async () => {
    process.env["PUSH_VAPID_SEED"] = "test-seed";
    const keys = await vapidKeys();
    expect(await vapidKeys()).toEqual(keys);
    expect(Buffer.from(keys.publicKey, "base64url")).toHaveLength(65);
    const device = p256.keygen();
    const payload = await buildPushPayload({ data: { title: "Promo", body: "Ce soir", url: "/offers" }, options: { ttl: 60 } }, { endpoint: "https://fcm.googleapis.com/fcm/send/abc", expirationTime: null, keys: { p256dh: b64(p256.getPublicKey(device.secretKey, false)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) } }, keys);
    expect(payload.headers.authorization).toMatch(/^vapid /i);
    expect(payload.body.byteLength).toBeGreaterThan(50);
  });
});
