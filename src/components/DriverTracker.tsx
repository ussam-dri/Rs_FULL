import { useQuery } from "@tanstack/react-query";
import { MapView, type MapPoint } from "@/components/MapView";
import { useI18n } from "@/i18n";
import type { OrderRow } from "@/lib/orders";
import { supabase } from "@/integrations/supabase/client";

export const DRIVER_LOCATION_REFRESH_MS = 60_000;

type DriverSpot = { latitude: number; longitude: number; updated_at: string; name: string };

/** Shows the customer where the delivery person is while their order is on its way. */
export function DriverTracker({ order }: { order: OrderRow }) {
  const { t, lang } = useI18n();
  const spot = useQuery({
    queryKey: ["driver-location", order.id], refetchInterval: DRIVER_LOCATION_REFRESH_MS, refetchOnWindowFocus: false, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("order_driver_location", { p_order_id: order.id });
      if (error) throw error;
      return data as unknown as DriverSpot | null;
    },
  });
  const points: MapPoint[] = [];
  if (spot.data) points.push({ id: "driver", lat: spot.data.latitude, lng: spot.data.longitude, kind: "driver", label: t.geo.driver });
  if (order.latitude != null && order.longitude != null) points.push({ id: "me", lat: order.latitude, lng: order.longitude, kind: "customer", label: t.geo.you });
  return (
    <section aria-label={t.geo.trackTitle} className="space-y-2">
      <h3 className="text-sm font-semibold">{t.geo.trackTitle}</h3>
      <p className="text-xs text-muted-foreground">{t.geo.everyMinute}</p>
      {spot.isPending ? <p role="status" className="text-sm text-muted-foreground">{t.common.loading}</p> : spot.isError ? <p role="alert" className="text-sm text-danger">{t.common.errorBody}</p> : !spot.data ? <p className="text-sm text-muted-foreground">{t.geo.noDriverPos}</p> : <>
        <MapView points={points} />
        <p className="text-xs text-muted-foreground">{t.geo.updated} : {new Intl.DateTimeFormat(lang, { timeStyle: "short", timeZone: "Africa/Casablanca" }).format(new Date(spot.data.updated_at))}</p>
      </>}
    </section>
  );
}
