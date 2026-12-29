import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { broadcastSchema, subscriptionSchema } from "./push-schema";

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  const { vapidKeys } = await import("./push.server");
  return { key: (await vapidKeys()).publicKey };
});

// Open to visitors on purpose: people turn notifications on before they have an account.
export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((d) => subscriptionSchema.parse(d))
  .handler(async ({ data }) => {
    const { saveSubscription } = await import("./push.server");
    await saveSubscription(data);
    return { ok: true };
  });

export const getBroadcastOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin !== true) throw new Error("NOT_ALLOWED");
    const { broadcastOverview } = await import("./push.server");
    return broadcastOverview();
  });

export const sendBroadcast = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => broadcastSchema.parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin !== true) throw new Error("NOT_ALLOWED");
    const { deliverBroadcast } = await import("./push.server");
    return deliverBroadcast(data, context.userId);
  });
