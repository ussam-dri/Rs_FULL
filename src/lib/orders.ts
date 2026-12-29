import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
export const OPEN_STATUSES: OrderStatus[] = ["new", "accepted", "preparing", "ready", "picked_up", "on_the_way"];
export const CLOSED_STATUSES: OrderStatus[] = ["delivered", "cancelled", "failed"];
const ORDER_SELECT = "id,order_number,status,total,subtotal,delivery_fee,created_at,customer_name,customer_phone,address,neighbourhood,landmark,delivery_note,pay_with,change_due,driver_id,cancel_reason,failure_reason,latitude,longitude,cash_collected,delivered_at,order_items(id,name_fr,name_ar,name_en,variant_name,quantity,line_total,note,sort_order,order_item_additives(id,name_fr,name_ar,name_en))" as const;

export async function fetchMyOrders(userId: string) {
  const { data, error } = await supabase.from("orders").select(ORDER_SELECT).eq("user_id", userId).order("created_at", { ascending: false }).order("id").limit(30);
  if (error) throw error;
  return data;
}
export async function fetchOpenOrders(driverId?: string) {
  let query = supabase.from("orders").select(ORDER_SELECT).in("status", OPEN_STATUSES);
  if (driverId) query = query.eq("driver_id", driverId);
  const { data, error } = await query.order("created_at").order("id").limit(200);
  if (error) throw error;
  return data;
}
export type OrderRow = Awaited<ReturnType<typeof fetchMyOrders>>[number];

/** Finished orders, newest first. Row-level access decides whose orders come back. */
export async function fetchHistory(from: string, driverId: string | null, limit: number) {
  let query = supabase.from("orders").select(ORDER_SELECT).in("status", CLOSED_STATUSES).gte("created_at", from);
  if (driverId) query = query.eq("driver_id", driverId);
  const { data, error } = await query.order("created_at", { ascending: false }).order("id").limit(limit);
  if (error) throw error;
  return data;
}
export type OrderStats = {
  total: number; delivered: number; cancelled: number; failed: number; revenue: number; cash: number;
  days: { day: string; orders: number; revenue: number }[];
  top_items: { name_fr: string; name_ar: string | null; name_en: string | null; quantity: number }[];
  drivers: { id: string; name: string; delivered: number; failed: number; cash: number }[];
};
export async function fetchOrderStats(from: string, driverId: string | null) {
  const { data, error } = await supabase.rpc("order_stats", { p_from: from, ...(driverId ? { p_driver_id: driverId } : {}) });
  if (error) throw error;
  return data as unknown as OrderStats;
}
export const restaurantQuery = queryOptions({
  queryKey: ["restaurant-point"], staleTime: Infinity,
  queryFn: async () => {
    const { data, error } = await supabase.from("settings").select("restaurant_latitude,restaurant_longitude").eq("id", 1).single();
    if (error) throw error;
    return data.restaurant_latitude != null && data.restaurant_longitude != null ? { lat: data.restaurant_latitude, lng: data.restaurant_longitude } : null;
  },
});
/** Delivered, cancelled and failed orders are finished: a client finds them under History, not with the current ones. */
export function isFinishedOrder(status: OrderStatus): boolean {
  return CLOSED_STATUSES.includes(status);
}
